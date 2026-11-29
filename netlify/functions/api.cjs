const serverless = require('serverless-http');
const app = require('../../server/server');
const connectDB = require('../../server/config/db');

const handler = serverless(app);

module.exports.handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  await connectDB();
  return handler(event, context);
};
