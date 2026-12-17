import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { sendJson } from './lib/auth.js';
import {
  handleControlMonitor,
  handleControlProbe,
  handleControlStatus,
  handleControlToggle
} from './lib/controlHandlers.js';
import { handleGatewayRequest } from './lib/gateway.js';
import { getEffectiveBackendUrl, readState } from './lib/store.js';
import { runActiveProbe } from './lib/telemetry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.CONTROL_PORT || process.env.PORT || 5050;
const HTML_FILE = path.join(__dirname, 'index.html');
const PROBE_INTERVAL_MS = Number(process.env.PROBE_INTERVAL_MS || 30000);

export const createControlServer = () =>
  http.createServer(async (req, res) => {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;

    // 1. Control UI
    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      const html = fs.readFileSync(HTML_FILE, 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    }

    // 2. Control & Monitoring Endpoints
    if (pathname === '/api/control/status') return handleControlStatus(req, res);
    if (pathname === '/api/control/toggle') return handleControlToggle(req, res);
    if (pathname === '/api/control/monitor') return handleControlMonitor(req, res);
    if (pathname === '/api/control/probe') return handleControlProbe(req, res);

    // 3. Reverse-Proxy Gateway for all ERP API & Upload traffic
    if (pathname.startsWith('/api/') || pathname.startsWith('/uploads/')) {
      return handleGatewayRequest(req, res);
    }

    return sendJson(res, 404, { success: false, message: 'Not Found' });
  });

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const server = createControlServer();
  server.listen(PORT, () => {
    console.log(`Vector Control & Gateway Microservice running on http://localhost:${PORT}`);
  });

  if (PROBE_INTERVAL_MS > 0) {
    setInterval(async () => {
      try {
        const state = await readState();
        if (getEffectiveBackendUrl(state)) {
          await runActiveProbe(state);
        }
      } catch (err) {
        console.error('Background probe error:', err.message);
      }
    }, PROBE_INTERVAL_MS).unref();
  }
}
