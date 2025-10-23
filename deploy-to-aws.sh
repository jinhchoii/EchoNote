#!/bin/bash

# EchoNote Deployment Script for AWS Elastic Beanstalk

echo "🚀 Deploying EchoNote to AWS Elastic Beanstalk"
echo "=============================================="

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo "❌ AWS CLI not found. Please install it first:"
    echo "   https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html"
    exit 1
fi

# Check if EB CLI is installed
if ! command -v eb &> /dev/null; then
    echo "❌ EB CLI not found. Please install it first:"
    echo "   pip install awsebcli"
    exit 1
fi

# Check if logged in to AWS
if ! aws sts get-caller-identity &> /dev/null; then
    echo "❌ Not logged in to AWS. Please run:"
    echo "   aws configure"
    exit 1
fi

# Create package.json if it doesn't exist
if [ ! -f package.json ]; then
    echo "📝 Creating package.json..."
    cat > package.json << EOF
{
  "name": "echonote",
  "version": "1.0.0",
  "description": "AI-powered meeting notes for Microsoft Teams",
  "main": "production-server.js",
  "scripts": {
    "start": "node production-server.js"
  },
  "dependencies": {
    "express": "^4.19.2"
  },
  "engines": {
    "node": "18.x"
  }
}
EOF
fi

# Create .ebextensions directory and config
echo "📝 Creating Elastic Beanstalk configuration..."
mkdir -p .ebextensions

# Create environment configuration
cat > .ebextensions/environment.config << EOF
option_settings:
  aws:elasticbeanstalk:application:environment:
    NODE_ENV: production
    PORT: 8080
  aws:elasticbeanstalk:container:nodejs:
    NodeCommand: "npm start"
    NodeVersion: 18.19.0
  aws:elasticbeanstalk:container:nodejs:staticfiles:
    /public: public
EOF

# Create .ebignore file
echo "📝 Creating .ebignore..."
cat > .ebignore << EOF
.git
.gitignore
README.md
.env
node_modules
*.log
.DS_Store
Thumbs.db
EOF

# Initialize Elastic Beanstalk
echo "🏗️  Initializing Elastic Beanstalk..."
eb init --platform node.js --region us-east-1

# Create environment
echo "🚀 Creating Elastic Beanstalk environment..."
eb create echonote-production

# Set environment variables
echo "🔧 Setting environment variables..."
echo "Please set these environment variables in AWS Console:"
echo "GRAPH_CLIENT_ID=your-client-id"
echo "GRAPH_CLIENT_SECRET=your-client-secret"
echo "GRAPH_TENANT_ID=your-tenant-id"
echo "WEBHOOK_SECRET=your-webhook-secret"

# Deploy
echo "🚀 Deploying to AWS..."
eb deploy

# Get app URL
echo "🌐 Getting app URL..."
APP_URL=$(eb status | grep "CNAME" | awk '{print $2}')
echo "✅ EchoNote deployed to: http://$APP_URL"

echo ""
echo "🎉 Deployment complete!"
echo ""
echo "📋 Next steps:"
echo "1. Set environment variables in AWS Console"
echo "2. Create Azure AD app registration"
echo "3. Configure Teams app manifest"
echo "4. Upload Teams app to Teams Admin Center"
echo "5. Test with real Teams meetings"
echo ""
echo "🔗 Your app URL: http://$APP_URL"
echo "📡 Health check: http://$APP_URL/health"
echo "🤖 Bot endpoint: http://$APP_URL/api/messages"
echo "🔔 Webhook: http://$APP_URL/webhooks/msgraph"
