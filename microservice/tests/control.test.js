import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vector-control-test-'));
process.env.CONTROL_SECRET = 'test-super-secret-key';
process.env.REQUIRE_CONTROL_SECRET = 'true';
process.env.GATEWAY_SHARED_SECRET = 'gw-shared-secret';
process.env.CONTROL_STATE_FILE = path.join(tempDir, 'state.json');
process.env.CONTROL_TELEMETRY_FILE = path.join(tempDir, 'telemetry.json');
process.env.PROBE_INTERVAL_MS = '0';

const { createControlServer } = await import('../server.js');
const { resolveGatewayTargetPath } = await import('../lib/gateway.js');

let mockBackendEnforcesGate = false;
let mockBackendServer;
let mockBackendUrl;
let controlServer;
let controlUrl;

const startServer = (server) =>
  new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });

test.before(async () => {
  mockBackendServer = http.createServer((req, res) => {
    const parsed = new URL(req.url || '/', 'http://127.0.0.1');
    if (mockBackendEnforcesGate && parsed.pathname.startsWith('/api')) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          success: false,
          code: 'SYSTEM_PAUSED',
          message: 'Paused by backend middleware'
        })
      );
    }

    if (req.method === 'GET' && parsed.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status: 'online', version: '1.0.0' }));
    }

    if (req.method === 'GET' && parsed.pathname === '/api/auth/me') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: false, message: 'No token provided' }));
    }

    if (parsed.pathname === '/api/employees') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          ok: true,
          page: parsed.searchParams.get('page'),
          gwHeader: req.headers['x-vector-gateway'],
          gwSecret: req.headers['x-gateway-secret']
        })
      );
    }

    if (req.method === 'POST' && parsed.pathname === '/api/auth/login') {
      let body = '';
      req.on('data', (c) => {
        body += c.toString();
      });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ loggedIn: true, received: JSON.parse(body || '{}') }));
      });
      return;
    }

    if (req.method === 'GET' && parsed.pathname === '/uploads/hello.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end('file-contents-ok');
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'Not Found' }));
  });

  mockBackendUrl = await startServer(mockBackendServer);
  controlServer = createControlServer();
  controlUrl = await startServer(controlServer);
});

test.after(async () => {
  await new Promise((r) => controlServer.close(r));
  await new Promise((r) => mockBackendServer.close(r));
  fs.rmSync(tempDir, { recursive: true, force: true });
});

const authHeaders = {
  'Content-Type': 'application/json',
  'x-control-key': 'test-super-secret-key'
};

test('UI HTML and vercel.json are safe and valid', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf-8');
  assert.equal(html.includes('vector-master-key-2026'), false);

  const vercelJson = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../vercel.json'), 'utf-8')
  );
  assert.equal(vercelJson.version, 2);
  assert.ok(Array.isArray(vercelJson.rewrites) && vercelJson.rewrites.length >= 2);
});

test('Rejects unauthorized control, monitor, and probe requests', async () => {
  const monRes = await fetch(`${controlUrl}/api/control/monitor`);
  assert.equal(monRes.status, 401);

  const togRes = await fetch(`${controlUrl}/api/control/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-control-key': 'wrong-key' },
    body: JSON.stringify({ systemEnabled: false })
  });
  assert.equal(togRes.status, 401);

  const probeRes = await fetch(`${controlUrl}/api/control/probe`, { method: 'POST' });
  assert.equal(probeRes.status, 401);
});

test('Public status endpoint responds and records poll telemetry', async () => {
  const res = await fetch(`${controlUrl}/api/control/status`, {
    headers: { 'user-agent': 'ControlTestClient/1.0' }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.systemEnabled, true);

  const monRes = await fetch(`${controlUrl}/api/control/monitor`, { headers: authHeaders });
  assert.equal(monRes.status, 200);
  const mon = await monRes.json();
  assert.equal(mon.security.usingDefaultSecret, false);
  assert.ok(mon.telemetry.statusPolls.total >= 1);
});

test('Gateway configures backend URL, proxies traffic, and enforces master & module switches', async () => {
  // Configure backendUrl via toggle API
  const cfgRes = await fetch(`${controlUrl}/api/control/toggle`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      systemEnabled: true,
      backendUrl: mockBackendUrl
    })
  });
  assert.equal(cfgRes.status, 200);
  const cfgData = await cfgRes.json();
  assert.equal(cfgData.effectiveBackendUrl, mockBackendUrl);

  // Proxied GET with query params
  const empRes = await fetch(`${controlUrl}/api/employees?page=2`);
  assert.equal(empRes.status, 200);
  const empData = await empRes.json();
  assert.equal(empData.ok, true);
  assert.equal(empData.page, '2');
  assert.equal(empData.gwHeader, 'active');
  assert.equal(empData.gwSecret, 'gw-shared-secret');

  // Proxied POST JSON
  const loginRes = await fetch(`${controlUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ceo@vector.test' })
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.equal(loginData.loggedIn, true);
  assert.equal(loginData.received.email, 'ceo@vector.test');

  // Proxied /uploads
  const upRes = await fetch(`${controlUrl}/uploads/hello.txt`);
  assert.equal(upRes.status, 200);
  assert.equal(await upRes.text(), 'file-contents-ok');

  // Pause only HR module
  const modRes = await fetch(`${controlUrl}/api/control/toggle`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ modules: { hr: false } })
  });
  assert.equal(modRes.status, 200);

  const hrBlocked = await fetch(`${controlUrl}/api/employees`);
  assert.equal(hrBlocked.status, 503);
  const hrBlockedBody = await hrBlocked.json();
  assert.equal(hrBlockedBody.code, 'SYSTEM_PAUSED');
  assert.equal(hrBlockedBody.module, 'hr');

  // Auth module still works while HR is paused
  const authStillOk = await fetch(`${controlUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'still@online.test' })
  });
  assert.equal(authStillOk.status, 200);

  // Master switch OFF blocks everything even when mock backend has NO middleware
  await fetch(`${controlUrl}/api/control/toggle`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ systemEnabled: false, modules: { hr: true } })
  });
  const pausedRes = await fetch(`${controlUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}'
  });
  assert.equal(pausedRes.status, 503);
  assert.equal((await pausedRes.json()).code, 'SYSTEM_PAUSED');
});

test('Active probe detects backend bypass vs verified pause', async () => {
  // Currently systemEnabled is false and mockBackendEnforcesGate is false => BYPASS_DETECTED
  mockBackendEnforcesGate = false;
  const bypassRes = await fetch(`${controlUrl}/api/control/probe`, {
    method: 'POST',
    headers: authHeaders
  });
  assert.equal(bypassRes.status, 200);
  const bypassData = await bypassRes.json();
  assert.equal(bypassData.probe.status, 'BYPASS_DETECTED');
  assert.equal(bypassData.probe.bypassDetected, true);

  // Now simulate backend enforcing 503 SYSTEM_PAUSED => PAUSED_VERIFIED
  mockBackendEnforcesGate = true;
  const verifiedRes = await fetch(`${controlUrl}/api/control/probe`, {
    method: 'POST',
    headers: authHeaders
  });
  assert.equal(verifiedRes.status, 200);
  const verifiedData = await verifiedRes.json();
  assert.equal(verifiedData.probe.status, 'PAUSED_VERIFIED');
  assert.equal(verifiedData.probe.bypassDetected, false);

  // Verify monitor payload aggregates gateway telemetry
  const monRes = await fetch(`${controlUrl}/api/control/monitor`, { headers: authHeaders });
  const mon = await monRes.json();
  assert.ok(mon.telemetry.gateway.totalRequests >= 6);
  assert.ok(mon.telemetry.gateway.blockedRequests >= 2);
  assert.ok(mon.telemetry.gateway.byModule.hr.total >= 2);
  assert.ok(mon.telemetry.gateway.byModule.auth.total >= 3);
});

test('Gateway blocks control-route path traversal and Vercel rewrite path extraction', async () => {
  const normalized = resolveGatewayTargetPath('/api/gateway?__proxyPath=/api/employees/../control/toggle&x=1');
  assert.equal(normalized.pathname, '/api/control/toggle');

  const apiRewrite = resolveGatewayTargetPath('/api/gateway?__vwApi=employees/42&page=3');
  assert.equal(apiRewrite.pathname, '/api/employees/42');
  assert.equal(apiRewrite.fullPath, '/api/employees/42?page=3');

  const uploadRewrite = resolveGatewayTargetPath('/api/gateway?__vwUpload=docs&__vwUpload=test.pdf');
  assert.equal(uploadRewrite.pathname, '/uploads/docs/test.pdf');
  assert.equal(uploadRewrite.fullPath, '/uploads/docs/test.pdf');

  const res = await fetch(`${controlUrl}/api/gateway?__proxyPath=/api/employees/../control/toggle`);
  assert.equal(res.status, 400);
});
