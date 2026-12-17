import { handleGatewayRequest } from '../lib/gateway.js';

export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req, res) {
  return handleGatewayRequest(req, res);
}
