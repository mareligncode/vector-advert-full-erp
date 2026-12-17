import { getClientIp, readRawBody, sendJson } from './auth.js';
import { getEffectiveBackendUrl, readState } from './store.js';
import { classifyModule, recordGatewayEvent } from './telemetry.js';

const HOP_BY_HOP_REQ_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'keep-alive',
  'upgrade',
  'te',
  'trailers',
  'proxy-authenticate',
  'proxy-authorization'
]);

const HOP_BY_HOP_RES_HEADERS = new Set([
  'connection',
  'content-length',
  'content-encoding',
  'transfer-encoding',
  'keep-alive',
  'upgrade',
  'te',
  'trailers'
]);

const UPSTREAM_TIMEOUT_MS = Number(process.env.GATEWAY_TIMEOUT_MS || 25000);

export const resolveGatewayTargetPath = (reqUrl) => {
  const parsed = new URL(reqUrl || '/', 'http://localhost');
  const override = parsed.searchParams.get('__proxyPath');
  parsed.searchParams.delete('__proxyPath');

  const apiSegments = parsed.searchParams.getAll('__vwApi');
  parsed.searchParams.delete('__vwApi');

  const uploadSegments = parsed.searchParams.getAll('__vwUpload');
  parsed.searchParams.delete('__vwUpload');

  let pathname = parsed.pathname;
  if (override) {
    pathname = override;
  } else if (apiSegments.length > 0) {
    pathname = `/api/${apiSegments.join('/')}`;
  } else if (uploadSegments.length > 0) {
    pathname = `/uploads/${uploadSegments.join('/')}`;
  }

  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  pathname = new URL(pathname, 'http://localhost').pathname;

  const search = parsed.searchParams.toString();
  return {
    pathname,
    fullPath: search ? `${pathname}?${search}` : pathname
  };
};

const sendGatewayCors = (req, res) => {
  const reqHeaders = req.headers['access-control-request-headers'];
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    reqHeaders || 'Content-Type, Authorization, ngrok-skip-browser-warning'
  );
};

export const handleGatewayRequest = async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendGatewayCors(req, res);
    if (typeof res.status === 'function') {
      return res.status(204).end();
    }
    res.writeHead(204);
    return res.end();
  }

  const startedAt = Date.now();
  const clientIp = getClientIp(req);
  const { pathname, fullPath } = resolveGatewayTargetPath(req.url);

  if (
    pathname.startsWith('/api/control') ||
    pathname === '/api/gateway' ||
    pathname.startsWith('/api/gateway/')
  ) {
    return sendJson(res, 400, {
      success: false,
      message: 'Invalid gateway target path'
    });
  }

  const moduleName = classifyModule(pathname);
  const state = await readState();

  // 1. Enforce Master Kill Switch
  if (!state.systemEnabled) {
    await recordGatewayEvent({
      method: req.method,
      pathname,
      moduleName,
      statusCode: 503,
      durationMs: Date.now() - startedAt,
      blocked: true,
      upstreamFailure: false,
      clientIp
    });
    return sendJson(res, 503, {
      success: false,
      code: 'SYSTEM_PAUSED',
      message: state.message
    });
  }

  // 2. Enforce Per-Module Toggle
  if (moduleName !== 'core' && state.modules && state.modules[moduleName] === false) {
    const moduleMsg = `${state.message} (Module "${moduleName}" is currently paused)`;
    await recordGatewayEvent({
      method: req.method,
      pathname,
      moduleName,
      statusCode: 503,
      durationMs: Date.now() - startedAt,
      blocked: true,
      upstreamFailure: false,
      clientIp
    });
    return sendJson(res, 503, {
      success: false,
      code: 'SYSTEM_PAUSED',
      module: moduleName,
      message: moduleMsg
    });
  }

  // 3. Resolve & Guard Upstream Backend URL
  const backendUrl = getEffectiveBackendUrl(state);
  if (!backendUrl) {
    await recordGatewayEvent({
      method: req.method,
      pathname,
      moduleName,
      statusCode: 503,
      durationMs: Date.now() - startedAt,
      blocked: false,
      upstreamFailure: true,
      clientIp
    });
    return sendJson(res, 503, {
      success: false,
      code: 'GATEWAY_UNCONFIGURED',
      message: 'Control gateway is active, but Backend URL is not configured yet.'
    });
  }

  const targetUrl = `${backendUrl}${fullPath}`;
  const incomingHost = String(req.headers.host || '').toLowerCase();
  const targetHost = new URL(backendUrl).host.toLowerCase();
  const hopCount = Number(req.headers['x-vector-gateway-hop'] || 0);
  if ((incomingHost && incomingHost === targetHost) || hopCount >= 2) {
    return sendJson(res, 508, {
      success: false,
      message: 'Gateway loop detected: Backend URL cannot point to this control microservice.'
    });
  }

  const forwardHeaders = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_REQ_HEADERS.has(lower) || value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) forwardHeaders.append(key, v);
    } else {
      forwardHeaders.set(key, String(value));
    }
  }

  forwardHeaders.set('x-forwarded-for', clientIp);
  if (incomingHost) forwardHeaders.set('x-forwarded-host', incomingHost);
  forwardHeaders.set('x-vector-gateway', 'active');
  forwardHeaders.set('x-vector-gateway-hop', String(hopCount + 1));

  if (process.env.GATEWAY_SHARED_SECRET) {
    forwardHeaders.set('x-gateway-secret', process.env.GATEWAY_SHARED_SECRET);
  }
  if (backendUrl.includes('ngrok')) {
    forwardHeaders.set('ngrok-skip-browser-warning', 'true');
  }

  let bodyBuffer = undefined;
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    bodyBuffer = await readRawBody(req);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstreamRes = await fetch(targetUrl, {
      method,
      headers: forwardHeaders,
      body: bodyBuffer && bodyBuffer.length > 0 ? bodyBuffer : undefined,
      redirect: 'manual',
      signal: controller.signal
    });

    const responseBuffer = Buffer.from(await upstreamRes.arrayBuffer());
    const durationMs = Date.now() - startedAt;

    await recordGatewayEvent({
      method,
      pathname,
      moduleName,
      statusCode: upstreamRes.status,
      durationMs,
      blocked: false,
      upstreamFailure: upstreamRes.status >= 502,
      clientIp
    });

    sendGatewayCors(req, res);
    upstreamRes.headers.forEach((value, key) => {
      if (HOP_BY_HOP_RES_HEADERS.has(key.toLowerCase())) return;
      if (key.toLowerCase() === 'set-cookie') return;
      res.setHeader(key, value);
    });
    if (typeof upstreamRes.headers.getSetCookie === 'function') {
      const cookies = upstreamRes.headers.getSetCookie();
      if (cookies.length > 0) res.setHeader('Set-Cookie', cookies);
    }

    if (typeof res.status === 'function' && typeof res.send === 'function') {
      return res.status(upstreamRes.status).send(responseBuffer);
    }
    res.writeHead(upstreamRes.status);
    return res.end(responseBuffer);
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const isTimeout = err.name === 'AbortError';
    const statusCode = isTimeout ? 504 : 502;

    await recordGatewayEvent({
      method,
      pathname,
      moduleName,
      statusCode,
      durationMs,
      blocked: false,
      upstreamFailure: true,
      clientIp
    });

    return sendJson(res, statusCode, {
      success: false,
      code: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
      message: isTimeout
        ? 'Backend server timed out while processing request.'
        : `Unable to reach ERP backend (${err.message}).`
    });
  } finally {
    clearTimeout(timeout);
  }
};
