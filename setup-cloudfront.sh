#!/bin/bash

# CloudFront Distribution Setup Script
# Creates and configures CloudFront distribution for Vivido AI

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
BUCKET_NAME="vivido-ai-app"
AWS_REGION="us-east-1"
DOMAIN_NAME=""  # Optional: your custom domain (e.g., app.vivido.ai)
ACM_CERTIFICATE_ARN=""  # Optional: ARN of ACM certificate for custom domain

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   CloudFront Setup Script${NC}"
echo -e "${BLUE}========================================${NC}\n"

# Check AWS CLI
if ! command -v aws &> /dev/null; then
    echo -e "${RED}Error: AWS CLI is not installed${NC}"
    exit 1
fi

# Verify S3 bucket exists
echo -e "${YELLOW}Verifying S3 bucket...${NC}"
if ! aws s3 ls "s3://${BUCKET_NAME}" &> /dev/null; then
    echo -e "${RED}Error: S3 bucket ${BUCKET_NAME} does not exist${NC}"
    echo "Run deploy.sh first to create the bucket"
    exit 1
fi
echo -e "${GREEN}✓ S3 bucket verified${NC}\n"

# Create CloudFront Origin Access Identity (OAI)
echo -e "${YELLOW}Creating CloudFront Origin Access Identity...${NC}"
OAI_ID=$(aws cloudfront create-cloud-front-origin-access-identity \
    --cloud-front-origin-access-identity-config \
    CallerReference="vivido-ai-$(date +%s)",Comment="Vivido AI OAI" \
    --query 'CloudFrontOriginAccessIdentity.Id' \
    --output text 2>/dev/null || echo "")

if [ -z "$OAI_ID" ]; then
    # OAI might already exist, try to get existing one
    echo -e "${YELLOW}Using existing Origin Access Identity...${NC}"
    OAI_ID=$(aws cloudfront list-cloud-front-origin-access-identities \
        --query "CloudFrontOriginAccessIdentityList.Items[?Comment=='Vivido AI OAI'].Id | [0]" \
        --output text)
fi

if [ -z "$OAI_ID" ] || [ "$OAI_ID" == "None" ]; then
    echo -e "${RED}Error: Could not create or find Origin Access Identity${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Origin Access Identity: ${OAI_ID}${NC}\n"

# Create CloudFront distribution configuration
echo -e "${YELLOW}Creating CloudFront distribution configuration...${NC}"

# Build aliases and certificate config
ALIASES_CONFIG=""
VIEWER_CERTIFICATE_CONFIG='"CloudFrontDefaultCertificate": true'

if [ -n "$DOMAIN_NAME" ] && [ -n "$ACM_CERTIFICATE_ARN" ]; then
    ALIASES_CONFIG='"Aliases": {
        "Quantity": 1,
        "Items": ["'$DOMAIN_NAME'"]
    },'
    VIEWER_CERTIFICATE_CONFIG='"ACMCertificateArn": "'$ACM_CERTIFICATE_ARN'",
    "SSLSupportMethod": "sni-only",
    "MinimumProtocolVersion": "TLSv1.2_2021"'
fi

cat > /tmp/cloudfront-config.json <<EOF
{
    "CallerReference": "vivido-ai-$(date +%s)",
    "Comment": "Vivido AI - React App Distribution",
    ${ALIASES_CONFIG}
    "DefaultRootObject": "index.html",
    "Origins": {
        "Quantity": 1,
        "Items": [
            {
                "Id": "S3-${BUCKET_NAME}",
                "DomainName": "${BUCKET_NAME}.s3.${AWS_REGION}.amazonaws.com",
                "S3OriginConfig": {
                    "OriginAccessIdentity": "origin-access-identity/cloudfront/${OAI_ID}"
                },
                "ConnectionAttempts": 3,
                "ConnectionTimeout": 10,
                "OriginShield": {
                    "Enabled": false
                }
            }
        ]
    },
    "DefaultCacheBehavior": {
        "TargetOriginId": "S3-${BUCKET_NAME}",
        "ViewerProtocolPolicy": "redirect-to-https",
        "AllowedMethods": {
            "Quantity": 2,
            "Items": ["GET", "HEAD"],
            "CachedMethods": {
                "Quantity": 2,
                "Items": ["GET", "HEAD"]
            }
        },
        "Compress": true,
        "CachePolicyId": "658327ea-f89d-4fab-a63d-7e88639e58f6",
        "OriginRequestPolicyId": "88a5eaf4-2fd4-4709-b370-b4c650ea3fcf",
        "ResponseHeadersPolicyId": "67f7725c-6f97-4210-82d7-5512b31e9d03",
        "SmoothStreaming": false,
        "ForwardedValues": {
            "QueryString": false,
            "Cookies": {
                "Forward": "none"
            },
            "Headers": {
                "Quantity": 0
            },
            "QueryStringCacheKeys": {
                "Quantity": 0
            }
        },
        "MinTTL": 0,
        "DefaultTTL": 86400,
        "MaxTTL": 31536000,
        "TrustedSigners": {
            "Enabled": false,
            "Quantity": 0
        },
        "TrustedKeyGroups": {
            "Enabled": false,
            "Quantity": 0
        },
        "FunctionAssociations": {
            "Quantity": 0
        }
    },
    "CustomErrorResponses": {
        "Quantity": 2,
        "Items": [
            {
                "ErrorCode": 403,
                "ResponsePagePath": "/index.html",
                "ResponseCode": "200",
                "ErrorCachingMinTTL": 300
            },
            {
                "ErrorCode": 404,
                "ResponsePagePath": "/index.html",
                "ResponseCode": "200",
                "ErrorCachingMinTTL": 300
            }
        ]
    },
    "Enabled": true,
    "ViewerCertificate": {
        ${VIEWER_CERTIFICATE_CONFIG}
    },
    "PriceClass": "PriceClass_100",
    "HttpVersion": "http2and3",
    "IsIPV6Enabled": true
}
EOF

# Create CloudFront distribution
echo -e "${YELLOW}Creating CloudFront distribution (this may take 5-10 minutes)...${NC}"
DISTRIBUTION_OUTPUT=$(aws cloudfront create-distribution \
    --distribution-config file:///tmp/cloudfront-config.json \
    --output json)

DISTRIBUTION_ID=$(echo $DISTRIBUTION_OUTPUT | jq -r '.Distribution.Id')
DISTRIBUTION_DOMAIN=$(echo $DISTRIBUTION_OUTPUT | jq -r '.Distribution.DomainName')

rm /tmp/cloudfront-config.json

if [ -z "$DISTRIBUTION_ID" ]; then
    echo -e "${RED}Error: Failed to create CloudFront distribution${NC}"
    exit 1
fi

echo -e "${GREEN}✓ CloudFront distribution created${NC}"
echo -e "${GREEN}  Distribution ID: ${DISTRIBUTION_ID}${NC}"
echo -e "${GREEN}  Domain: ${DISTRIBUTION_DOMAIN}${NC}\n"

# Update S3 bucket policy to allow CloudFront OAI access
echo -e "${YELLOW}Updating S3 bucket policy for CloudFront access...${NC}"

OAI_CANONICAL_USER=$(aws cloudfront get-cloud-front-origin-access-identity \
    --id ${OAI_ID} \
    --query 'CloudFrontOriginAccessIdentity.S3CanonicalUserId' \
    --output text)

cat > /tmp/bucket-policy-cloudfront.json <<EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "CloudFrontOAIAccess",
            "Effect": "Allow",
            "Principal": {
                "CanonicalUser": "${OAI_CANONICAL_USER}"
            },
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::${BUCKET_NAME}/*"
        }
    ]
}
EOF

aws s3api put-bucket-policy \
    --bucket ${BUCKET_NAME} \
    --policy file:///tmp/bucket-policy-cloudfront.json

rm /tmp/bucket-policy-cloudfront.json
echo -e "${GREEN}✓ S3 bucket policy updated${NC}\n"

# Wait for distribution to be deployed
echo -e "${YELLOW}Waiting for CloudFront distribution to deploy...${NC}"
echo -e "${YELLOW}This typically takes 5-15 minutes. You can continue working.${NC}\n"

aws cloudfront wait distribution-deployed --id ${DISTRIBUTION_ID}

echo -e "${GREEN}✓ CloudFront distribution deployed${NC}\n"

# Save configuration
echo -e "${YELLOW}Saving configuration...${NC}"
cat > cloudfront-config.txt <<EOF
# Vivido AI CloudFront Configuration
# Generated: $(date)

CLOUDFRONT_DISTRIBUTION_ID="${DISTRIBUTION_ID}"
CLOUDFRONT_DOMAIN="${DISTRIBUTION_DOMAIN}"
S3_BUCKET="${BUCKET_NAME}"
AWS_REGION="${AWS_REGION}"
OAI_ID="${OAI_ID}"
EOF

if [ -n "$DOMAIN_NAME" ]; then
    echo "CUSTOM_DOMAIN=\"${DOMAIN_NAME}\"" >> cloudfront-config.txt
fi

echo -e "${GREEN}✓ Configuration saved to cloudfront-config.txt${NC}\n"

# Display success message
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}   CloudFront Setup Complete!${NC}"
echo -e "${GREEN}========================================${NC}\n"

echo -e "${BLUE}CloudFront URL:${NC}"
echo -e "https://${DISTRIBUTION_DOMAIN}\n"

if [ -n "$DOMAIN_NAME" ]; then
    echo -e "${BLUE}Custom Domain:${NC}"
    echo -e "https://${DOMAIN_NAME}\n"
    
    echo -e "${YELLOW}Next Steps for Custom Domain:${NC}"
    echo -e "1. Go to Route 53 console"
    echo -e "2. Create/Update A record for ${DOMAIN_NAME}"
    echo -e "3. Set Alias to CloudFront distribution: ${DISTRIBUTION_DOMAIN}"
    echo -e "4. Wait for DNS propagation (5-10 minutes)\n"
fi

echo -e "${YELLOW}Update deploy.sh:${NC}"
echo -e "Set CLOUDFRONT_DISTRIBUTION_ID=\"${DISTRIBUTION_ID}\" in deploy.sh\n"

echo -e "${YELLOW}Test your deployment:${NC}"
echo -e "curl -I https://${DISTRIBUTION_DOMAIN}\n"

echo -e "${GREEN}Configuration saved to: cloudfront-config.txt${NC}"
