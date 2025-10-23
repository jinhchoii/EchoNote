exports.handler = async (event) => {
  const body = JSON.parse(event.body);
  const { text } = body;
  
  let response;
  if (text === 'help') {
    response = {
      type: 'message',
      text: '🤖 EchoNote Commands:\n• "help" - Show this help\n• "status" - Check status\n• "generate notes" - Create notes'
    };
  } else if (text === 'status') {
    response = {
      type: 'message',
      text: '📊 EchoNote Status: ✅ Running smoothly!'
    };
  } else if (text === 'generate notes') {
    response = {
      type: 'message',
      text: '🤖 Generating AI meeting notes... This will take a few moments.'
    };
  } else {
    response = {
      type: 'message',
      text: '👋 Hello! I\'m EchoNote. Say "help" for commands.'
    };
  }
  
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    },
    body: JSON.stringify(response)
  };
};
