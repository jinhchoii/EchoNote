#!/bin/bash

# Local testing script for EchoNote
# This script tests the local development environment

set -e

echo "🧪 EchoNote Local Testing"
echo "========================="

# Check if local server is running
echo "🔍 Checking if local server is running..."
if curl -s http://localhost:3000/health > /dev/null 2>&1; then
    echo "✅ Local server is running"
else
    echo "❌ Local server is not running. Please start it first:"
    echo "   npm run dev"
    exit 1
fi

echo ""

# Test 1: Health check
echo "📝 Test 1: Health check..."
HEALTH_RESPONSE=$(curl -s http://localhost:3000/health)
if echo "$HEALTH_RESPONSE" | jq -e '.status' > /dev/null; then
    echo "✅ Health check passed"
    echo "Response: $HEALTH_RESPONSE"
else
    echo "❌ Health check failed"
    echo "Response: $HEALTH_RESPONSE"
    exit 1
fi

echo ""

# Test 2: Webhook validation
echo "📝 Test 2: Webhook validation..."
WEBHOOK_RESPONSE=$(curl -s -X POST http://localhost:3000/webhooks/msgraph \
    -H "Content-Type: application/json" \
    -d '{"validationToken": "local-test-token"}')

if [ "$WEBHOOK_RESPONSE" = "local-test-token" ]; then
    echo "✅ Webhook validation test passed"
else
    echo "❌ Webhook validation test failed"
    echo "Response: $WEBHOOK_RESPONSE"
    exit 1
fi

echo ""

# Test 3: Mock webhook notification
echo "📝 Test 3: Mock webhook notification..."
NOTIFICATION_RESPONSE=$(curl -s -X POST http://localhost:3000/webhooks/msgraph \
    -H "Content-Type: application/json" \
    -d '{
        "value": [
            {
                "subscriptionId": "local-test-subscription",
                "changeType": "created",
                "resource": "/drives/local-test-drive/items/local-test-item",
                "resourceData": {
                    "@odata.type": "#Microsoft.Graph.driveItem",
                    "@odata.id": "drives/local-test-drive/items/local-test-item",
                    "id": "local-test-item"
                }
            }
        ]
    }')

if echo "$NOTIFICATION_RESPONSE" | jq -e '.message' > /dev/null; then
    echo "✅ Mock notification test passed"
    echo "Response: $NOTIFICATION_RESPONSE"
else
    echo "❌ Mock notification test failed"
    echo "Response: $NOTIFICATION_RESPONSE"
    exit 1
fi

echo ""

# Test 4: Mock S3 event
echo "📝 Test 4: Mock S3 event..."
S3_RESPONSE=$(curl -s -X POST http://localhost:3000/mock/s3-event \
    -H "Content-Type: application/json")

if echo "$S3_RESPONSE" | jq -e '.message' > /dev/null; then
    echo "✅ Mock S3 event test passed"
    echo "Response: $S3_RESPONSE"
else
    echo "❌ Mock S3 event test failed"
    echo "Response: $S3_RESPONSE"
    exit 1
fi

echo ""

# Test 5: Mock SNS event
echo "📝 Test 5: Mock SNS event..."
SNS_RESPONSE=$(curl -s -X POST http://localhost:3000/mock/sns-event \
    -H "Content-Type: application/json")

if echo "$SNS_RESPONSE" | jq -e '.message' > /dev/null; then
    echo "✅ Mock SNS event test passed"
    echo "Response: $SNS_RESPONSE"
else
    echo "❌ Mock SNS event test failed"
    echo "Response: $SNS_RESPONSE"
    exit 1
fi

echo ""
echo "🎉 All local tests passed!"
echo ""
echo "📋 Local development endpoints:"
echo "  GET  http://localhost:3000/health - Health check"
echo "  GET  http://localhost:3000/test/webhook - Test webhook"
echo "  POST http://localhost:3000/webhooks/msgraph - Microsoft Graph webhook"
echo "  POST http://localhost:3000/mock/s3-event - Mock S3 event"
echo "  POST http://localhost:3000/mock/sns-event - Mock SNS event"
echo ""
echo "🔧 To test the full pipeline:"
echo "  1. POST to /webhooks/msgraph with a mock notification"
echo "  2. POST to /mock/s3-event to trigger download"
echo "  3. POST to /mock/sns-event to trigger AI processing"
echo "  4. Check the console logs for processing steps"
