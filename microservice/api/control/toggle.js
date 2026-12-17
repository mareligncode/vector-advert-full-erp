import { handleControlToggle } from '../../lib/controlHandlers.js';

export default async function handler(req, res) {
  return handleControlToggle(req, res);
}
