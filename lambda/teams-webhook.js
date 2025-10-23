exports.handler = async (event) => {
  const body = JSON.parse(event.body);
  const { meetingId, recordingUrl, participants } = body;
  
  console.log(`🎥 Processing Teams meeting: ${meetingId}`);
  console.log(`📹 Recording URL: ${recordingUrl}`);
  console.log(`👥 Participants: ${participants.join(', ')}`);
  
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    },
    body: JSON.stringify({ message: 'Teams webhook processed' })
  };
};
