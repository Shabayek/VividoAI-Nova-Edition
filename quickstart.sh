#!/bin/bash

# Vivido AI - Quick Start Deployment
# One-command deployment for first-time setup

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

clear

echo -e "${CYAN}"
cat << "EOF"
╦  ╦╦╦  ╦╦╔╦╗╔═╗  ╔═╗╦  
╚╗╔╝║╚╗╔╝║ ║║║ ║  ╠═╣║  
 ╚╝ ╩ ╚╝ ╩═╩╝╚═╝  ╩ ╩╩  
                        
   Quick Start Deployment
EOF
echo -e "${NC}\n"

echo -e "${BLUE}This script will:${NC}"
echo -e "  1. Check prerequisites"
echo -e "  2. Deploy infrastructure (CloudFormation)"
echo -e "  3. Build and deploy your application"
echo -e "  4. Provide access URLs\n"

read -p "$(echo -e ${YELLOW}Continue? [y/N]: ${NC})" -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${RED}Deployment cancelled${NC}"
    exit 1
fi

echo ""

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

# Check AWS CLI
if ! command -v aws &> /dev/null; then
    echo -e "${RED}✗ AWS CLI not found${NC}"
    echo -e "  Install from: https://aws.amazon.com/cli/"
    exit 1
fi
echo -e "${GREEN}✓ AWS CLI installed${NC}"

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}✗ Node.js not found${NC}"
    echo -e "  Install from: https://nodejs.org/"
    exit 1
fi
echo -e "${GREEN}✓ Node.js installed ($(node --version))${NC}"

# Check npm
if ! command -v npm &> /dev/null; then
    echo -e "${RED}✗ npm not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ npm installed ($(npm --version))${NC}"

# Check jq
if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}⚠ jq not found (optional, but recommended)${NC}"
    echo -e "  Install: brew install jq (macOS) or apt-get install jq (Linux)"
fi

# Check AWS credentials
echo -e "${YELLOW}Checking AWS credentials...${NC}"
if ! aws sts get-caller-identity &> /dev/null; then
    echo -e "${RED}✗ AWS credentials not configured${NC}"
    echo -e "  Run: aws configure"
    exit 1
fi

AWS_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
AWS_USER=$(aws sts get-caller-identity --query Arn --output text | cut -d'/' -f2)
echo -e "${GREEN}✓ AWS credentials verified${NC}"
echo -e "  Account: ${AWS_ACCOUNT}"
echo -e "  User: ${AWS_USER}\n"

# Get configuration
echo -e "${BLUE}Configuration:${NC}\n"

read -p "$(echo -e ${YELLOW}S3 Bucket Name [vivido-ai-app]: ${NC})" BUCKET_NAME
BUCKET_NAME=${BUCKET_NAME:-vivido-ai-app}

read -p "$(echo -e ${YELLOW}AWS Region [us-east-1]: ${NC})" AWS_REGION
AWS_REGION=${AWS_REGION:-us-east-1}

read -p "$(echo -e ${YELLOW}Custom Domain (optional, press Enter to skip): ${NC})" CUSTOM_DOMAIN

if [ -n "$CUSTOM_DOMAIN" ]; then
    read -p "$(echo -e ${YELLOW}ACM Certificate ARN (must be in us-east-1): ${NC})" ACM_CERT_ARN
fi

echo ""

# Confirm
echo -e "${BLUE}Deployment Configuration:${NC}"
echo -e "  Bucket: ${BUCKET_NAME}"
echo -e "  Region: ${AWS_REGION}"
if [ -n "$CUSTOM_DOMAIN" ]; then
    echo -e "  Domain: ${CUSTOM_DOMAIN}"
    echo -e "  Certificate: ${ACM_CERT_ARN}"
fi
echo ""

read -p "$(echo -e ${YELLOW}Proceed with deployment? [y/N]: ${NC})" -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${RED}Deployment cancelled${NC}"
    exit 1
fi

echo ""

# Update configuration files
echo -e "${YELLOW}Updating configuration files...${NC}"

# Update deploy.sh
sed -i.bak "s/^BUCKET_NAME=.*/BUCKET_NAME=\"${BUCKET_NAME}\"/" deploy.sh
sed -i.bak "s/^AWS_REGION=.*/AWS_REGION=\"${AWS_REGION}\"/" deploy.sh

# Update deploy-cloudformation.sh
sed -i.bak "s/^BUCKET_NAME=.*/BUCKET_NAME=\"${BUCKET_NAME}\"/" deploy-cloudformation.sh

if [ -n "$CUSTOM_DOMAIN" ]; then
    sed -i.bak "s/^CUSTOM_DOMAIN=.*/CUSTOM_DOMAIN=\"${CUSTOM_DOMAIN}\"/" deploy-cloudformation.sh
    sed -i.bak "s/^ACM_CERTIFICATE_ARN=.*/ACM_CERTIFICATE_ARN=\"${ACM_CERT_ARN}\"/" deploy-cloudformation.sh
fi

rm -f *.bak

echo -e "${GREEN}✓ Configuration updated${NC}\n"

# Deploy infrastructure
echo -e "${YELLOW}Deploying infrastructure with CloudFormation...${NC}"
./deploy-cloudformation.sh

# Get CloudFront Distribution ID
if command -v jq &> /dev/null; then
    DISTRIBUTION_ID=$(aws cloudformation describe-stacks \
        --stack-name vivido-ai-stack \
        --query 'Stacks[0].Outputs[?OutputKey==`CloudFrontDistributionId`].OutputValue' \
        --output text)
    
    # Update deploy.sh with Distribution ID
    sed -i.bak "s/^CLOUDFRONT_DISTRIBUTION_ID=.*/CLOUDFRONT_DISTRIBUTION_ID=\"${DISTRIBUTION_ID}\"/" deploy.sh
    rm -f deploy.sh.bak
    
    echo -e "${GREEN}✓ CloudFront Distribution ID configured${NC}\n"
fi

# Deploy application
echo -e "${YELLOW}Building and deploying application...${NC}"
./deploy.sh

# Final message
echo -e "${GREEN}"
cat << "EOF"
╔═══════════════════════════════════════╗
║   🎉 Deployment Complete! 🎉         ║
╚═══════════════════════════════════════╝
EOF
echo -e "${NC}\n"

echo -e "${BLUE}Your application is now live!${NC}\n"

if [ -f cloudfront-config.txt ]; then
    echo -e "${YELLOW}Configuration saved to: cloudfront-config.txt${NC}\n"
    cat cloudfront-config.txt
    echo ""
fi

echo -e "${BLUE}Next Steps:${NC}"
echo -e "  1. Test your application at the URLs above"
echo -e "  2. Configure custom domain in Route 53 (if applicable)"
echo -e "  3. Set up CI/CD pipeline (see DEPLOYMENT.md)"
echo -e "  4. Monitor costs in AWS Cost Explorer\n"

echo -e "${YELLOW}Useful Commands:${NC}"
echo -e "  Deploy updates:  ${GREEN}./deploy.sh${NC}"
echo -e "  View logs:       ${GREEN}aws cloudfront get-distribution --id \$DISTRIBUTION_ID${NC}"
echo -e "  Check costs:     ${GREEN}aws ce get-cost-and-usage --time-period Start=\$(date -d '1 month ago' +%Y-%m-01),End=\$(date +%Y-%m-%d) --granularity MONTHLY --metrics BlendedCost${NC}\n"

echo -e "${CYAN}Thank you for using Vivido AI!${NC}\n"
