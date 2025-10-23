#!/bin/bash

# EchoNote Deployment Script for Heroku

echo "🚀 Deploying EchoNote to Heroku"
echo "================================"

# Check if Heroku CLI is installed
if ! command -v heroku &> /dev/null; then
    echo "❌ Heroku CLI not found. Please install it first:"
    echo "   https://devcenter.heroku.com/articles/heroku-cli"
    exit 1
fi

# Check if logged in to Heroku
if ! heroku auth:whoami &> /dev/null; then
    echo "❌ Not logged in to Heroku. Please run:"
    echo "   heroku login"
    exit 1
fi

# Create Procfile
echo "📝 Creating Procfile..."
echo "web: node production-server.js" > Procfile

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

# Create Heroku app
echo "🏗️  Creating Heroku app..."
heroku create echonote-teams

# Set environment variables
echo "🔧 Setting environment variables..."
echo "Please set these environment variables in Heroku:"
echo "heroku config:set GRAPH_CLIENT_ID=your-client-id"
echo "heroku config:set GRAPH_CLIENT_SECRET=your-client-secret"
echo "heroku config:set GRAPH_TENANT_ID=your-tenant-id"
echo "heroku config:set WEBHOOK_SECRET=your-webhook-secret"

# Deploy
echo "🚀 Deploying to Heroku..."
git add .
git commit -m "Deploy EchoNote to production"
git push heroku main

# Get app URL
echo "🌐 Getting app URL..."
APP_URL=$(heroku apps:info --json | jq -r '.app.web_url')
echo "✅ EchoNote deployed to: $APP_URL"

echo ""
echo "🎉 Deployment complete!"
echo ""
echo "📋 Next steps:"
echo "1. Set environment variables in Heroku dashboard"
echo "2. Create Azure AD app registration"
echo "3. Configure Teams app manifest"
echo "4. Upload Teams app to Teams Admin Center"
echo "5. Test with real Teams meetings"
echo ""
echo "🔗 Your app URL: $APP_URL"
echo "📡 Health check: $APP_URL/health"
echo "🤖 Bot endpoint: $APP_URL/api/messages"
echo "🔔 Webhook: $APP_URL/webhooks/msgraph"
