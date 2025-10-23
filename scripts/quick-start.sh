#!/bin/bash

# EchoNote Quick Start Script
# This script helps you get started with EchoNote deployment

set -e

echo "🚀 EchoNote Quick Start"
echo "======================="

# Check prerequisites
echo "📋 Checking prerequisites..."

# Check if AWS CLI is configured
if ! aws sts get-caller-identity > /dev/null 2>&1; then
    echo "❌ AWS CLI not configured. Please run 'aws configure' first."
    exit 1
fi

# Check if CDK is installed
if ! command -v cdk &> /dev/null; then
    echo "❌ AWS CDK not installed. Installing..."
    npm install -g aws-cdk
fi

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not installed. Please install Node.js 18+ first."
    exit 1
fi

echo "✅ Prerequisites check passed"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Build the project
echo "🔨 Building the project..."
npm run build

# Check if .env file exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Creating from template..."
    cp env.example .env
    echo ""
    echo "📝 IMPORTANT: Please edit .env file with your configuration:"
    echo "   1. AWS_ACCOUNT_ID - Your AWS account ID"
    echo "   2. GRAPH_TENANT_ID - Your Microsoft 365 tenant ID"
    echo "   3. GRAPH_CLIENT_ID - Your Azure AD app client ID"
    echo "   4. GRAPH_CLIENT_SECRET - Your Azure AD app client secret"
    echo ""
    echo "Press Enter when you've updated the .env file..."
    read
fi

# Validate environment variables
echo "🔍 Validating environment variables..."
source .env

required_vars=(
    "AWS_ACCOUNT_ID"
    "GRAPH_TENANT_ID"
    "GRAPH_CLIENT_ID"
    "GRAPH_CLIENT_SECRET"
)

for var in "${required_vars[@]}"; do
    if [ -z "${!var}" ] || [ "${!var}" = "your-account-id" ] || [ "${!var}" = "your-tenant-id" ] || [ "${!var}" = "your-client-id" ] || [ "${!var}" = "your-client-secret" ]; then
        echo "❌ Please update $var in your .env file"
        exit 1
    fi
done

echo "✅ Environment variables validated"

# Bootstrap CDK if needed
echo "🏗️  Bootstrapping CDK (if needed)..."
cdk bootstrap --region ca-central-1

# Deploy the stack
echo "🚀 Deploying EchoNote stack..."
cdk deploy --require-approval never

# Get the API Gateway URL
echo "🔗 Getting API Gateway URL..."
API_GATEWAY_URL=$(aws cloudformation describe-stacks \
    --stack-name EchoNoteStack \
    --query 'Stacks[0].Outputs[?OutputKey==`ApiGatewayUrl`].OutputValue' \
    --output text)

if [ -n "$API_GATEWAY_URL" ] && [ "$API_GATEWAY_URL" != "None" ]; then
    echo "✅ API Gateway URL: $API_GATEWAY_URL"
    
    # Update .env file with API Gateway URL
    if ! grep -q "API_GATEWAY_URL" .env; then
        echo "API_GATEWAY_URL=$API_GATEWAY_URL" >> .env
    fi
    
    # Test the webhook endpoint
    echo "🧪 Testing webhook endpoint..."
    HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API_GATEWAY_URL/webhooks/msgraph" \
        -H "Content-Type: application/json" \
        -d '{"validationToken": "quick-start-test"}')
    
    if [ "$HTTP_STATUS" = "200" ]; then
        echo "✅ Webhook endpoint is working"
    else
        echo "⚠️  Webhook endpoint returned status: $HTTP_STATUS"
    fi
else
    echo "❌ Could not get API Gateway URL"
fi

echo ""
echo "🎉 EchoNote deployment completed!"
echo ""
echo "📋 Next steps:"
echo "1. Set up Microsoft Graph webhook subscriptions:"
echo "   ./scripts/setup-graph-webhook.sh"
echo ""
echo "2. Test the system:"
echo "   ./scripts/test-webhook.sh"
echo ""
echo "3. Monitor system health:"
echo "   ./scripts/monitor.sh"
echo ""
echo "4. Upload a test video to OneDrive/SharePoint to test end-to-end"
echo ""
echo "🔗 Useful links:"
echo "- AWS Console: https://console.aws.amazon.com/"
echo "- Microsoft Graph Explorer: https://developer.microsoft.com/en-us/graph/graph-explorer"
echo "- Teams Developer Portal: https://dev.teams.microsoft.com/"
echo ""
echo "📚 Documentation:"
echo "- README.md - Overview and features"
echo "- IMPLEMENTATION_GUIDE.md - Detailed setup instructions"
echo "- DEPLOYMENT.md - Production deployment guide"




