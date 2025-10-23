#!/bin/bash

# EchoNote Monitoring Script
# This script provides monitoring and health checks for EchoNote

set -e

echo "📊 EchoNote Monitoring Dashboard"
echo "================================"

# Check AWS CLI configuration
echo "🔍 Checking AWS CLI configuration..."
if aws sts get-caller-identity > /dev/null 2>&1; then
    ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
    REGION=$(aws configure get region)
    echo "✅ AWS CLI configured (Account: $ACCOUNT_ID, Region: $REGION)"
else
    echo "❌ AWS CLI not configured or no permissions"
    exit 1
fi

echo ""

# Check Lambda functions
echo "🔧 Lambda Functions Status:"
echo "---------------------------"

LAMBDA_FUNCTIONS=(
    "EchoNote-MsgraphWebhook"
    "EchoNote-DownloadRecording"
    "EchoNote-BedrockAgent"
)

for func in "${LAMBDA_FUNCTIONS[@]}"; do
    if aws lambda get-function --function-name "$func" > /dev/null 2>&1; then
        echo "✅ $func - Active"
    else
        echo "❌ $func - Not found"
    fi
done

echo ""

# Check DynamoDB tables
echo "🗄️  DynamoDB Tables Status:"
echo "---------------------------"

TABLES=(
    "EchoNote-MeetingState"
    "EchoNote-Artifacts"
)

for table in "${TABLES[@]}"; do
    if aws dynamodb describe-table --table-name "$table" > /dev/null 2>&1; then
        ITEM_COUNT=$(aws dynamodb describe-table --table-name "$table" --query 'Table.ItemCount' --output text)
        echo "✅ $table - Active (Items: $ITEM_COUNT)"
    else
        echo "❌ $table - Not found"
    fi
done

echo ""

# Check S3 buckets
echo "🪣 S3 Buckets Status:"
echo "--------------------"

BUCKETS=(
    "echonote-raw-recordings-$ACCOUNT_ID-$REGION"
    "echonote-curated-data-$ACCOUNT_ID-$REGION"
)

for bucket in "${BUCKETS[@]}"; do
    if aws s3 ls "s3://$bucket" > /dev/null 2>&1; then
        OBJECT_COUNT=$(aws s3 ls "s3://$bucket" --recursive | wc -l)
        echo "✅ $bucket - Active (Objects: $OBJECT_COUNT)"
    else
        echo "❌ $bucket - Not found"
    fi
done

echo ""

# Check recent CloudWatch logs
echo "📝 Recent CloudWatch Logs:"
echo "-------------------------"

LOG_GROUPS=(
    "/aws/lambda/EchoNote-MsgraphWebhook"
    "/aws/lambda/EchoNote-DownloadRecording"
    "/aws/lambda/EchoNote-BedrockAgent"
)

for log_group in "${LOG_GROUPS[@]}"; do
    if aws logs describe-log-groups --log-group-name-prefix "$log_group" > /dev/null 2>&1; then
        echo "✅ $log_group - Available"
        
        # Get recent log events (last 1 hour)
        RECENT_LOGS=$(aws logs filter-log-events \
            --log-group-name "$log_group" \
            --start-time $(date -d '1 hour ago' +%s)000 \
            --query 'events[].message' \
            --output text 2>/dev/null | wc -l)
        
        echo "   Recent events (last hour): $RECENT_LOGS"
    else
        echo "❌ $log_group - Not found"
    fi
done

echo ""

# Check SNS topics
echo "📢 SNS Topics Status:"
echo "--------------------"

SNS_TOPICS=$(aws sns list-topics --query 'Topics[?contains(TopicArn, `EchoNote`)]' --output text)
if [ -n "$SNS_TOPICS" ]; then
    echo "✅ EchoNote notification topics found"
    echo "$SNS_TOPICS"
else
    echo "❌ No EchoNote SNS topics found"
fi

echo ""

# Check API Gateway
echo "🌐 API Gateway Status:"
echo "----------------------"

API_GATEWAY_URL=$(aws cloudformation describe-stacks \
    --stack-name EchoNoteStack \
    --query 'Stacks[0].Outputs[?OutputKey==`ApiGatewayUrl`].OutputValue' \
    --output text 2>/dev/null)

if [ -n "$API_GATEWAY_URL" ] && [ "$API_GATEWAY_URL" != "None" ]; then
    echo "✅ API Gateway URL: $API_GATEWAY_URL"
    
    # Test webhook endpoint
    WEBHOOK_URL="$API_GATEWAY_URL/webhooks/msgraph"
    HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$WEBHOOK_URL" \
        -H "Content-Type: application/json" \
        -d '{"validationToken": "health-check"}')
    
    if [ "$HTTP_STATUS" = "200" ]; then
        echo "✅ Webhook endpoint is responding"
    else
        echo "❌ Webhook endpoint returned status: $HTTP_STATUS"
    fi
else
    echo "❌ API Gateway URL not found"
fi

echo ""

# System health summary
echo "📊 System Health Summary:"
echo "------------------------"

# Count active components
ACTIVE_LAMBDAS=$(aws lambda list-functions --query 'Functions[?contains(FunctionName, `EchoNote`)].FunctionName' --output text | wc -w)
ACTIVE_TABLES=$(aws dynamodb list-tables --query 'TableNames[?contains(@, `EchoNote`)]' --output text | wc -w)
ACTIVE_BUCKETS=$(aws s3 ls | grep "echonote" | wc -l)

echo "Active Lambda Functions: $ACTIVE_LAMBDAS"
echo "Active DynamoDB Tables: $ACTIVE_TABLES"
echo "Active S3 Buckets: $ACTIVE_BUCKETS"

if [ "$ACTIVE_LAMBDAS" -ge 3 ] && [ "$ACTIVE_TABLES" -ge 2 ] && [ "$ACTIVE_BUCKETS" -ge 2 ]; then
    echo "✅ System appears healthy"
else
    echo "⚠️  System may have issues - check individual components"
fi

echo ""
echo "🔗 Useful Commands:"
echo "-------------------"
echo "View logs: aws logs tail /aws/lambda/EchoNote-MsgraphWebhook --follow"
echo "Check DynamoDB: aws dynamodb scan --table-name EchoNote-MeetingState"
echo "List S3 objects: aws s3 ls s3://echonote-curated-data-$ACCOUNT_ID-$REGION --recursive"
echo "Test webhook: curl -X POST $API_GATEWAY_URL/webhooks/msgraph -H 'Content-Type: application/json' -d '{\"validationToken\": \"test\"}'"

