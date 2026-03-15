#!/bin/bash

# Vivido AI Deployment Script
# Deploys React app to S3 + CloudFront

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
BUCKET_NAME="vivido-ai-app"
CLOUDFRONT_DISTRIBUTION_ID="E2SHHEG02I30N1"
AWS_REGION="us-east-1"
DOMAIN_NAME=""  # Optional: your custom domain (e.g., app.vivido.ai)

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   Vivido AI Deployment Script${NC}"
echo -e "${BLUE}========================================${NC}\n"

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo -e "${RED}Error: AWS CLI is not installed${NC}"
    echo "Install it from: https://aws.amazon.com/cli/"
    exit 1
fi

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo -e "${RED}Error: Node.js is not installed${NC}"
    exit 1
fi

# Check AWS credentials
echo -e "${YELLOW}Checking AWS credentials...${NC}"
if ! aws sts get-caller-identity &> /dev/null; then
    echo -e "${RED}Error: AWS credentials not configured${NC}"
    echo "Run: aws configure"
    exit 1
fi
echo -e "${GREEN}✓ AWS credentials verified${NC}\n"

# Install dependencies
echo -e "${YELLOW}Installing dependencies...${NC}"
npm install
echo -e "${GREEN}✓ Dependencies installed${NC}\n"

# Build the application
echo -e "${YELLOW}Building application...${NC}"
npm run build
echo -e "${GREEN}✓ Build completed${NC}\n"

# Check if build directory exists
if [ ! -d "dist" ]; then
    echo -e "${RED}Error: Build directory 'dist' not found${NC}"
    exit 1
fi

# Create S3 bucket if it doesn't exist
echo -e "${YELLOW}Checking S3 bucket...${NC}"
if aws s3 ls "s3://${BUCKET_NAME}" 2>&1 | grep -q 'NoSuchBucket'; then
    echo -e "${YELLOW}Creating S3 bucket: ${BUCKET_NAME}${NC}"
    
    if [ "$AWS_REGION" == "us-east-1" ]; then
        aws s3 mb "s3://${BUCKET_NAME}" --region ${AWS_REGION}
    else
        aws s3 mb "s3://${BUCKET_NAME}" --region ${AWS_REGION} --create-bucket-configuration LocationConstraint=${AWS_REGION}
    fi
    
    # Enable static website hosting
    aws s3 website "s3://${BUCKET_NAME}" \
        --index-document index.html \
        --error-document index.html
    
    echo -e "${GREEN}✓ S3 bucket created${NC}"
else
    echo -e "${GREEN}✓ S3 bucket exists${NC}"
fi

# Set bucket policy for CloudFront access
echo -e "${YELLOW}Configuring bucket policy...${NC}"
cat > /tmp/bucket-policy.json <<EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::${BUCKET_NAME}/*"
        }
    ]
}
EOF

aws s3api put-bucket-policy \
    --bucket ${BUCKET_NAME} \
    --policy file:///tmp/bucket-policy.json

rm /tmp/bucket-policy.json
echo -e "${GREEN}✓ Bucket policy configured${NC}\n"

# Upload files to S3 with optimized cache headers
echo -e "${YELLOW}Uploading files to S3...${NC}"

# Upload all files except index.html with long cache (1 year)
aws s3 sync dist/ "s3://${BUCKET_NAME}" \
    --delete \
    --cache-control "public, max-age=31536000, immutable" \
    --exclude "index.html" \
    --exclude "*.map"

# Upload index.html with short cache (5 minutes)
aws s3 cp dist/index.html "s3://${BUCKET_NAME}/index.html" \
    --cache-control "public, max-age=300, must-revalidate" \
    --content-type "text/html"

echo -e "${GREEN}✓ Files uploaded to S3${NC}\n"

# Invalidate CloudFront cache if distribution ID is set
if [ -n "$CLOUDFRONT_DISTRIBUTION_ID" ]; then
    echo -e "${YELLOW}Invalidating CloudFront cache...${NC}"
    INVALIDATION_ID=$(aws cloudfront create-invalidation \
        --distribution-id ${CLOUDFRONT_DISTRIBUTION_ID} \
        --paths "/*" \
        --query 'Invalidation.Id' \
        --output text)
    
    echo -e "${GREEN}✓ CloudFront invalidation created: ${INVALIDATION_ID}${NC}"
    echo -e "${YELLOW}Waiting for invalidation to complete (this may take 1-2 minutes)...${NC}"
    
    aws cloudfront wait invalidation-completed \
        --distribution-id ${CLOUDFRONT_DISTRIBUTION_ID} \
        --id ${INVALIDATION_ID}
    
    echo -e "${GREEN}✓ CloudFront cache invalidated${NC}\n"
else
    echo -e "${YELLOW}⚠ CloudFront distribution ID not set. Skipping cache invalidation.${NC}"
    echo -e "${YELLOW}  Run setup-cloudfront.sh to create CloudFront distribution${NC}\n"
fi

# Display deployment info
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}   Deployment Successful!${NC}"
echo -e "${GREEN}========================================${NC}\n"

echo -e "${BLUE}S3 Website URL:${NC}"
echo -e "http://${BUCKET_NAME}.s3-website-${AWS_REGION}.amazonaws.com\n"

if [ -n "$CLOUDFRONT_DISTRIBUTION_ID" ]; then
    CLOUDFRONT_DOMAIN=$(aws cloudfront get-distribution \
        --id ${CLOUDFRONT_DISTRIBUTION_ID} \
        --query 'Distribution.DomainName' \
        --output text)
    
    echo -e "${BLUE}CloudFront URL:${NC}"
    echo -e "https://${CLOUDFRONT_DOMAIN}\n"
fi

if [ -n "$DOMAIN_NAME" ]; then
    echo -e "${BLUE}Custom Domain:${NC}"
    echo -e "https://${DOMAIN_NAME}\n"
fi

echo -e "${YELLOW}Next Steps:${NC}"
if [ -z "$CLOUDFRONT_DISTRIBUTION_ID" ]; then
    echo -e "1. Run ${GREEN}./setup-cloudfront.sh${NC} to create CloudFront distribution"
    echo -e "2. Update CLOUDFRONT_DISTRIBUTION_ID in this script"
    echo -e "3. (Optional) Configure custom domain in Route 53"
else
    echo -e "1. Test your application at the URLs above"
    echo -e "2. (Optional) Configure custom domain in Route 53"
fi

echo ""
