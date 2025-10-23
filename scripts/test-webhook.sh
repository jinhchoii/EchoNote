#!/bin/bash

# Webhook Testing Script
# This script tests the EchoNote webhook endpoint

set -e

echo "🧪 Testing EchoNote webhook endpoint..."

# Check if API Gateway URL is set
if [ -z "$API_GATEWAY_URL" ]; then
    echo "❌ API_GATEWAY_URL environment variable is not set"
    echo "Please set it in your .env file or export it:"
    echo "export API_GATEWAY_URL=https://your-api-gateway-url.amazonaws.com"
    exit 1
fi

WEBHOOK_URL="$API_GATEWAY_URL/webhooks/msgraph"

echo "🔗 Testing webhook URL: $WEBHOOK_URL"

# Test 1: Webhook validation
echo "📝 Test 1: Webhook validation..."
VALIDATION_RESPONSE=$(curl -s -X POST "$WEBHOOK_URL" \
    -H "Content-Type: application/json" \
    -d '{"validationToken": "test-validation-token"}')

if [ "$VALIDATION_RESPONSE" = "test-validation-token" ]; then
    echo "✅ Webhook validation test passed"
else
    echo "❌ Webhook validation test failed"
    echo "Response: $VALIDATION_RESPONSE"
    exit 1
fi

# Test 2: Mock webhook notification
echo "📝 Test 2: Mock webhook notification..."
MOCK_NOTIFICATION='{
    "value": [
        {
            "subscriptionId": "test-subscription-id",
            "changeType": "created",
            "resource": "/drives/test-drive-id/items/test-item-id",
            "resourceData": {
                "@odata.type": "#Microsoft.Graph.driveItem",
                "@odata.id": "drives/test-drive-id/items/test-item-id",
                "id": "test-item-id"
            }
        }
    ]
}'

NOTIFICATION_RESPONSE=$(curl -s -X POST "$WEBHOOK_URL" \
    -H "Content-Type: application/json" \
    -d "$MOCK_NOTIFICATION")

if echo "$NOTIFICATION_RESPONSE" | jq -e '.message' > /dev/null; then
    echo "✅ Mock notification test passed"
    echo "Response: $NOTIFICATION_RESPONSE"
else
    echo "❌ Mock notification test failed"
    echo "Response: $NOTIFICATION_RESPONSE"
    exit 1
fi

# Test 3: Check CloudWatch logs
echo "📝 Test 3: Checking CloudWatch logs..."
echo "Please check the following CloudWatch log groups for recent activity:"
echo "- /aws/lambda/EchoNote-MsgraphWebhook"
echo "- /aws/lambda/EchoNote-DownloadRecording"
echo "- /aws/lambda/EchoNote-BedrockAgent"

# Test 4: Check DynamoDB tables
echo "📝 Test 4: Checking DynamoDB tables..."
echo "Please verify the following DynamoDB tables have been updated:"
echo "- EchoNote-MeetingState"
echo "- EchoNote-Artifacts"

echo ""
echo "✅ Webhook testing completed!"
echo ""
echo "📋 Next steps:"
echo "1. Check CloudWatch logs for any errors"
echo "2. Verify DynamoDB tables have new entries"
echo "3. Test with a real file upload to OneDrive/SharePoint"
echo "4. Monitor the SNS notifications"
echo ""
echo "🔍 Useful AWS CLI commands:"
echo "- aws logs describe-log-groups --log-group-name-prefix '/aws/lambda/EchoNote'"
echo "- aws dynamodb scan --table-name EchoNote-MeetingState"
echo "- aws sns list-topics"

