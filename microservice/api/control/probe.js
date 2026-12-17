import { handleControlProbe } from '../../lib/controlHandlers.js';

export default async function handler(req, res) {
  return handleControlProbe(req, res);
}
