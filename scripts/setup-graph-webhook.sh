#!/bin/bash

# Microsoft Graph Webhook Setup Script
# This script helps set up Microsoft Graph webhook subscriptions for EchoNote

set -e

echo "🔗 Setting up Microsoft Graph webhook subscriptions..."

# Check if required environment variables are set
source .env

required_vars=(
    "GRAPH_TENANT_ID"
    "GRAPH_CLIENT_ID"
    "GRAPH_CLIENT_SECRET"
    "API_GATEWAY_URL"
)

for var in "${required_vars[@]}"; do
    if [ -z "${!var}" ]; then
        echo "❌ Required environment variable $var is not set"
        echo "Please check your .env file"
        exit 1
    fi
done

echo "✅ Environment variables validated"

# Get access token
echo "🔑 Getting Microsoft Graph access token..."
ACCESS_TOKEN=$(curl -s -X POST "https://login.microsoftonline.com/$GRAPH_TENANT_ID/oauth2/v2.0/token" \
    -H "Content-Type: application/x-www-form-urlencoded" \
    -d "client_id=$GRAPH_CLIENT_ID" \
    -d "client_secret=$GRAPH_CLIENT_SECRET" \
    -d "scope=https://graph.microsoft.com/.default" \
    -d "grant_type=client_credentials" | jq -r '.access_token')

if [ "$ACCESS_TOKEN" = "null" ] || [ -z "$ACCESS_TOKEN" ]; then
    echo "❌ Failed to get access token"
    exit 1
fi

echo "✅ Access token obtained"

# Create webhook subscription for OneDrive changes
echo "📁 Creating OneDrive webhook subscription..."
ONEDRIVE_SUBSCRIPTION=$(curl -s -X POST "https://graph.microsoft.com/v1.0/subscriptions" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
        \"changeType\": \"created\",
        \"notificationUrl\": \"$API_GATEWAY_URL/webhooks/msgraph\",
        \"resource\": \"/me/drive/root\",
        \"expirationDateTime\": \"$(date -u -d '+3 days' --iso-8601=seconds)\",
        \"clientState\": \"echonote-webhook-secret\"
    }")

ONEDRIVE_SUBSCRIPTION_ID=$(echo $ONEDRIVE_SUBSCRIPTION | jq -r '.id')
echo "✅ OneDrive subscription created: $ONEDRIVE_SUBSCRIPTION_ID"

# Create webhook subscription for SharePoint changes
echo "🏢 Creating SharePoint webhook subscription..."
SHAREPOINT_SUBSCRIPTION=$(curl -s -X POST "https://graph.microsoft.com/v1.0/subscriptions" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
        \"changeType\": \"created\",
        \"notificationUrl\": \"$API_GATEWAY_URL/webhooks/msgraph\",
        \"resource\": \"/sites/root/lists/Documents/drive/root\",
        \"expirationDateTime\": \"$(date -u -d '+3 days' --iso-8601=seconds)\",
        \"clientState\": \"echonote-webhook-secret\"
    }")

SHAREPOINT_SUBSCRIPTION_ID=$(echo $SHAREPOINT_SUBSCRIPTION | jq -r '.id')
echo "✅ SharePoint subscription created: $SHAREPOINT_SUBSCRIPTION_ID"

# Save subscription IDs
echo "💾 Saving subscription IDs..."
cat > webhook-subscriptions.json << EOF
{
    "onedrive": {
        "subscriptionId": "$ONEDRIVE_SUBSCRIPTION_ID",
        "resource": "/me/drive/root",
        "createdAt": "$(date -u --iso-8601=seconds)"
    },
    "sharepoint": {
        "subscriptionId": "$SHAREPOINT_SUBSCRIPTION_ID",
        "resource": "/sites/root/lists/Documents/drive/root",
        "createdAt": "$(date -u --iso-8601=seconds)"
    }
}
EOF

echo "✅ Webhook subscriptions created successfully!"
echo ""
echo "📋 Subscription Details:"
echo "- OneDrive: $ONEDRIVE_SUBSCRIPTION_ID"
echo "- SharePoint: $SHAREPOINT_SUBSCRIPTION_ID"
echo ""
echo "⚠️  Important Notes:"
echo "1. Webhook subscriptions expire in 3 days"
echo "2. You'll need to renew them before expiration"
echo "3. Test the webhook endpoint to ensure it's working"
echo ""
echo "🧪 To test the webhook:"
echo "1. Upload a test file to OneDrive or SharePoint"
echo "2. Check the API Gateway logs"
echo "3. Verify the Lambda function execution"

