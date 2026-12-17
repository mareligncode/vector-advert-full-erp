import crypto from 'crypto';

const DEFAULT_DEV_SECRET = 'vector-master-key-2026';
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_AUTH_FAILURES = 25;

const failedAttemptsByIp = new Map();

export const isSecretConfigured = () => Boolean(process.env.CONTROL_SECRET && process.env.CONTROL_SECRET.trim());

const getExpectedSecret = () => {
  const configured = process.env.CONTROL_SECRET?.trim();
  if (configured) return configured;
  if (process.env.REQUIRE_CONTROL_SECRET === 'true') return '';
  return DEFAULT_DEV_SECRET;
};

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest();

export const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
};

export const checkRateLimit = (ip) => {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry) return { allowed: true };
  if (now - entry.windowStart > RATE_WINDOW_MS) {
    failedAttemptsByIp.delete(ip);
    return { allowed: true };
  }
  if (entry.count >= MAX_AUTH_FAILURES) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((RATE_WINDOW_MS - (now - entry.windowStart)) / 1000)
    };
  }
  return { allowed: true };
};

const recordFailure = (ip) => {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    failedAttemptsByIp.set(ip, { count: 1, windowStart: now });
    return;
  }
  entry.count += 1;
};

const clearFailures = (ip) => {
  failedAttemptsByIp.delete(ip);
};

export const verifyControlRequest = (req) => {
  const ip = getClientIp(req);
  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    return {
      ok: false,
      statusCode: 429,
      message: `Too many invalid attempts. Retry in ${rate.retryAfterSeconds}s.`
    };
  }

  const expected = getExpectedSecret();
  if (!expected) {
    return {
      ok: false,
      statusCode: 500,
      message: 'CONTROL_SECRET environment variable is required but not configured.'
    };
  }

  const provided = typeof req.headers['x-control-key'] === 'string'
    ? req.headers['x-control-key'].trim()
    : '';

  if (!provided || !crypto.timingSafeEqual(sha256(provided), sha256(expected))) {
    recordFailure(ip);
    return {
      ok: false,
      statusCode: 401,
      message: 'Unauthorized: Invalid Control Secret Key'
    };
  }

  clearFailures(ip);
  return { ok: true, ip };
};

export const setControlCorsHeaders = (res, methods = 'GET, POST, OPTIONS') => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-control-key');
  res.setHeader('Cache-Control', 'no-store');
};

export const sendJson = (res, statusCode, payload, methods = 'GET, POST, OPTIONS') => {
  setControlCorsHeaders(res, methods);
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(statusCode).json(payload);
  }
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
};

export const readRawBody = (req, maxBytes = 25 * 1024 * 1024) =>
  new Promise((resolve, reject) => {
    if (req.body !== undefined && req.body !== null) {
      if (Buffer.isBuffer(req.body)) return resolve(req.body);
      if (typeof req.body === 'string') return resolve(Buffer.from(req.body, 'utf-8'));
      if (typeof req.body === 'object') return resolve(Buffer.from(JSON.stringify(req.body), 'utf-8'));
    }

    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

export const readJsonBody = async (req) => {
  if (req.body !== undefined && req.body !== null && !Buffer.isBuffer(req.body)) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body || '{}');
    }
    if (typeof req.body === 'object') {
      return req.body;
    }
  }
  const raw = await readRawBody(req, 1024 * 1024);
  const text = raw.toString('utf-8').trim();
  return text ? JSON.parse(text) : {};
};
