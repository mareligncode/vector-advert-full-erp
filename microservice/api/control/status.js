import { handleControlStatus } from '../../lib/controlHandlers.js';

export default async function handler(req, res) {
  return handleControlStatus(req, res);
}
