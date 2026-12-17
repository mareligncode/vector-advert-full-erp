import { handleControlMonitor } from '../../lib/controlHandlers.js';

export default async function handler(req, res) {
  return handleControlMonitor(req, res);
}
