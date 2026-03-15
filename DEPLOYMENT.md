# Vivido AI - AWS Deployment Guide

Complete guide for deploying Vivido AI to AWS using S3 + CloudFront.

## 📋 Prerequisites

1. **AWS Account** with appropriate permissions
2. **AWS CLI** installed and configured
3. **Node.js** (v18 or higher)
4. **Git** (optional, for version control)

### Install AWS CLI

```bash
# macOS
brew install awscli

# Linux
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

# Windows
# Download from: https://awscli.amazonaws.com/AWSCLIV2.msi
```

### Configure AWS CLI

```bash
aws configure
# Enter:
# - AWS Access Key ID
# - AWS Secret Access Key
# - Default region (us-east-1 recommended)
# - Default output format (json)
```

---

## 🚀 Deployment Options

### Option 1: Quick Deployment (Bash Scripts)

**Best for:** Quick setup, manual control

1. **Setup CloudFront Distribution**
   ```bash
   chmod +x setup-cloudfront.sh
   ./setup-cloudfront.sh
   ```
   
   This creates:
   - CloudFront distribution
   - Origin Access Identity
   - S3 bucket policy
   
   Takes ~10-15 minutes.

2. **Update deploy.sh**
   
   Open `deploy.sh` and set the CloudFront Distribution ID:
   ```bash
   CLOUDFRONT_DISTRIBUTION_ID="E1234567890ABC"  # From setup output
   ```

3. **Deploy Application**
   ```bash
   chmod +x deploy.sh
   ./deploy.sh
   ```
   
   This:
   - Builds the React app
   - Uploads to S3
   - Invalidates CloudFront cache

---

### Option 2: Infrastructure as Code (CloudFormation)

**Best for:** Reproducible infrastructure, team environments

1. **Deploy Infrastructure**
   ```bash
   chmod +x deploy-cloudformation.sh
   ./deploy-cloudformation.sh
   ```
   
   This creates:
   - S3 bucket with versioning
   - CloudFront distribution
   - Origin Access Identity
   - Security headers policy
   - All necessary IAM policies

2. **Update deploy.sh**
   
   Copy the Distribution ID from the output:
   ```bash
   CLOUDFRONT_DISTRIBUTION_ID="E1234567890ABC"
   ```

3. **Deploy Application**
   ```bash
   ./deploy.sh
   ```

---

## 🔧 Configuration

### Custom Domain Setup

1. **Request SSL Certificate (ACM)**
   
   ⚠️ **Must be in us-east-1 region for CloudFront**
   
   ```bash
   aws acm request-certificate \
     --domain-name app.vivido.ai \
     --validation-method DNS \
     --region us-east-1
   ```

2. **Validate Certificate**
   
   - Go to ACM Console
   - Add DNS validation records to Route 53
   - Wait for validation (5-30 minutes)

3. **Update Configuration**
   
   In `setup-cloudfront.sh` or `deploy-cloudformation.sh`:
   ```bash
   DOMAIN_NAME="app.vivido.ai"
   ACM_CERTIFICATE_ARN="arn:aws:acm:us-east-1:123456789012:certificate/abc-123"
   ```

4. **Create Route 53 Record**
   
   ```bash
   # Get CloudFront domain from output
   CLOUDFRONT_DOMAIN="d1234567890abc.cloudfront.net"
   
   # Create A record (Alias)
   aws route53 change-resource-record-sets \
     --hosted-zone-id Z1234567890ABC \
     --change-batch '{
       "Changes": [{
         "Action": "CREATE",
         "ResourceRecordSet": {
           "Name": "app.vivido.ai",
           "Type": "A",
           "AliasTarget": {
             "HostedZoneId": "Z2FDTNDATAQYW2",
             "DNSName": "'$CLOUDFRONT_DOMAIN'",
             "EvaluateTargetHealth": false
           }
         }
       }]
     }'
   ```

---

## 📊 Cost Optimization

### 1. Enable Compression

Already configured in scripts:
```javascript
Compress: true  // Reduces transfer by ~70%
```

### 2. Optimize Cache Headers

In `deploy.sh`:
```bash
# Static assets: 1 year cache
--cache-control "public, max-age=31536000, immutable"

# index.html: 5 minutes cache
--cache-control "public, max-age=300, must-revalidate"
```

### 3. Use Price Class 100

Configured in CloudFormation:
```yaml
PriceClass: PriceClass_100  # US, Canada, Europe only
```

For global traffic, change to:
```yaml
PriceClass: PriceClass_All  # All edge locations
```

### 4. Monitor Costs

```bash
# Check current month costs
aws ce get-cost-and-usage \
  --time-period Start=$(date -d "1 month ago" +%Y-%m-01),End=$(date +%Y-%m-%d) \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=SERVICE
```

---

## 🔄 CI/CD Integration

### GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to AWS

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build
        run: npm run build
      
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      
      - name: Deploy to S3
        run: |
          aws s3 sync dist/ s3://vivido-ai-app \
            --delete \
            --cache-control "public, max-age=31536000, immutable" \
            --exclude "index.html"
          
          aws s3 cp dist/index.html s3://vivido-ai-app/index.html \
            --cache-control "public, max-age=300, must-revalidate"
      
      - name: Invalidate CloudFront
        run: |
          aws cloudfront create-invalidation \
            --distribution-id ${{ secrets.CLOUDFRONT_DISTRIBUTION_ID }} \
            --paths "/*"
```

Add secrets in GitHub:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `CLOUDFRONT_DISTRIBUTION_ID`

---

## 🛠️ Troubleshooting

### Issue: "Access Denied" when accessing CloudFront URL

**Solution:** Check S3 bucket policy allows CloudFront OAI:

```bash
aws s3api get-bucket-policy --bucket vivido-ai-app
```

Should include CloudFront OAI principal.

---

### Issue: Changes not appearing after deployment

**Solution:** Clear CloudFront cache:

```bash
aws cloudfront create-invalidation \
  --distribution-id E1234567890ABC \
  --paths "/*"
```

---

### Issue: 403 Forbidden on routes

**Solution:** CloudFront custom error responses should redirect to index.html (already configured in scripts).

---

### Issue: CORS errors

**Solution:** S3 bucket CORS is configured in CloudFormation template. Verify:

```bash
aws s3api get-bucket-cors --bucket vivido-ai-app
```

---

## 📈 Monitoring

### CloudWatch Metrics

```bash
# CloudFront requests
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name Requests \
  --dimensions Name=DistributionId,Value=E1234567890ABC \
  --start-time $(date -u -d '1 day ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Sum
```

### Access Logs

Enable CloudFront logging in CloudFormation:

```yaml
Logging:
  Bucket: vivido-ai-logs.s3.amazonaws.com
  Prefix: cloudfront/
  IncludeCookies: false
```

---

## 🔒 Security Best Practices

### 1. Enable S3 Versioning
Already configured in CloudFormation template.

### 2. Use CloudFront Security Headers
Configured via ResponseHeadersPolicy:
- HSTS
- X-Content-Type-Options
- X-Frame-Options
- Referrer-Policy
- XSS-Protection

### 3. Restrict S3 Access
Only CloudFront OAI can access S3 (configured in bucket policy).

### 4. Use HTTPS Only
`ViewerProtocolPolicy: redirect-to-https`

### 5. Enable WAF (Optional)

```bash
# Create WAF Web ACL
aws wafv2 create-web-acl \
  --name vivido-ai-waf \
  --scope CLOUDFRONT \
  --default-action Allow={} \
  --rules file://waf-rules.json \
  --region us-east-1
```

---

## 🧹 Cleanup

### Delete CloudFormation Stack

```bash
aws cloudformation delete-stack --stack-name vivido-ai-stack
```

### Manual Cleanup

```bash
# Empty S3 bucket
aws s3 rm s3://vivido-ai-app --recursive

# Delete bucket
aws s3 rb s3://vivido-ai-app

# Delete CloudFront distribution
aws cloudfront delete-distribution \
  --id E1234567890ABC \
  --if-match ETAG_VALUE
```

---

## 📞 Support

For issues or questions:
1. Check AWS CloudFormation console for stack events
2. Review CloudWatch logs
3. Verify IAM permissions
4. Check AWS Service Health Dashboard

---

## 📝 Cost Estimate

Based on 10,000 users/month:

| Service | Cost |
|---------|------|
| S3 Storage | $0.001 |
| S3 Requests | $0.01 |
| CloudFront Transfer | $8.50 |
| CloudFront Requests | $0.40 |
| Route 53 | $0.50 |
| **Total** | **~$9.41/month** |

All Bedrock, Rekognition, Polly costs are on user's AWS account.

---

## ✅ Deployment Checklist

- [ ] AWS CLI installed and configured
- [ ] Node.js installed
- [ ] Scripts have execute permissions (`chmod +x *.sh`)
- [ ] (Optional) Custom domain registered
- [ ] (Optional) ACM certificate created in us-east-1
- [ ] Run `setup-cloudfront.sh` or `deploy-cloudformation.sh`
- [ ] Update `CLOUDFRONT_DISTRIBUTION_ID` in `deploy.sh`
- [ ] Run `./deploy.sh`
- [ ] Test application at CloudFront URL
- [ ] (Optional) Configure custom domain in Route 53
- [ ] Set up CI/CD pipeline (optional)
- [ ] Enable monitoring and alerts

---

**Deployment Time:** ~15-20 minutes for first deployment

**Subsequent Deployments:** ~2-3 minutes
