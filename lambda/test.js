exports.handler = async (event) => {
  const result = {
    meetingId: 'test-123',
    status: 'completed',
    notes: {
      summary: 'Test meeting completed successfully',
      actionItems: ['Test item 1', 'Test item 2'],
      participants: ['User 1', 'User 2']
    }
  };
  
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    },
    body: JSON.stringify({
      message: 'Full pipeline test completed',
      result
    })
  };
};
