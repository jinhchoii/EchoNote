#!/bin/bash

# EchoNote Deployment Script
# This script deploys the EchoNote infrastructure to AWS

set -e

echo "🚀 Starting EchoNote deployment..."

# Check prerequisites
echo "📋 Checking prerequisites..."

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo "❌ AWS CLI is not installed. Please install it first."
    exit 1
fi

# Check if CDK is installed
if ! command -v cdk &> /dev/null; then
    echo "❌ AWS CDK is not installed. Please install it first: npm install -g aws-cdk"
    exit 1
fi

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install it first."
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install it first."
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
    echo "📝 Please edit .env file with your configuration before continuing."
    echo "Press Enter when ready..."
    read
fi

    # Validate environment variables
    echo "🔍 Validating environment variables..."
    source .env

    required_vars=(
        "AWS_REGION"
        "GRAPH_TENANT_ID"
        "GRAPH_CLIENT_ID"
        "GRAPH_CLIENT_SECRET"
    )

    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            echo "❌ Required environment variable $var is not set"
            exit 1
        fi
    done

    echo "✅ Environment variables validated"

    # Bootstrap CDK if needed
    echo "🏗️  Bootstrapping CDK..."
    cdk bootstrap --region $AWS_REGION

    # Deploy the stack
    echo "🚀 Deploying EchoNote stack..."
    cdk deploy --require-approval never

    echo "✅ Deployment completed successfully!"
    echo ""
    echo "📋 Next steps:"
    echo "1. Configure Microsoft Graph webhook subscriptions"
    echo "2. Set up Teams app registration"
    echo "3. Test the webhook endpoint"
    echo "4. Configure monitoring and alerts"
    echo ""
    echo "🔗 Useful links:"
    echo "- AWS Console: https://console.aws.amazon.com/"
    echo "- Microsoft Graph Explorer: https://developer.microsoft.com/en-us/graph/graph-explorer"
    echo "- Teams Developer Portal: https://dev.teams.microsoft.com/"

