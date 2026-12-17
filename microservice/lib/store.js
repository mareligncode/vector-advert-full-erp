import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, '');
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const STATE_REDIS_KEY = 'vector_erp_control_state';
const TELEMETRY_REDIS_KEY = 'vector_erp_control_telemetry';

const getStateFile = () =>
  process.env.CONTROL_STATE_FILE ||
  (process.env.VERCEL
    ? '/tmp/vector_control_state.json'
    : path.resolve(__dirname, '../state.json'));

const getTelemetryFile = () =>
  process.env.CONTROL_TELEMETRY_FILE ||
  (process.env.VERCEL
    ? '/tmp/vector_control_telemetry.json'
    : path.resolve(__dirname, '../telemetry.json'));

export const MODULE_KEYS = [
  'auth',
  'hr',
  'inventory',
  'crm',
  'orders',
  'billing',
  'production',
  'marketing'
];

export const DEFAULT_MODULES = Object.freeze({
  auth: true,
  hr: true,
  inventory: true,
  crm: true,
  orders: true,
  billing: true,
  production: true,
  marketing: true
});

export const DEFAULT_STATE = {
  systemEnabled: true,
  message:
    'The system encountered an unusual problem. There may be unauthorized or malicious activity detected, or the server contract has been paused.',
  updatedAt: new Date().toISOString(),
  backendUrl: '',
  frontendUrl: '',
  modules: { ...DEFAULT_MODULES }
};

export const createDefaultTelemetry = () => ({
  startedAt: new Date().toISOString(),
  statusPolls: {
    total: 0,
    lastAt: null,
    lastIp: null,
    lastUserAgent: null,
    recentSources: []
  },
  gateway: {
    totalRequests: 0,
    allowedRequests: 0,
    blockedRequests: 0,
    error4xx: 0,
    error5xx: 0,
    upstreamFailures: 0,
    totalLatencyMs: 0,
    avgLatencyMs: 0,
    lastRequestAt: null,
    byModule: {},
    recentEvents: []
  },
  lastProbe: null
});

export const getStorageMode = () => {
  if (REDIS_URL && REDIS_TOKEN) return 'redis';
  if (process.env.VERCEL) return 'tmp';
  return 'file';
};

export const normalizeHttpUrl = (value) => {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format. Must start with http:// or https://');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
};

export const getEnvBackendUrl = () => {
  const raw = process.env.ERP_BACKEND_URL || process.env.BACKEND_URL || '';
  if (!raw.trim()) return '';
  try {
    return normalizeHttpUrl(raw);
  } catch {
    return '';
  }
};

export const getEnvFrontendUrl = () => {
  const raw = process.env.ERP_FRONTEND_URL || process.env.FRONTEND_URL || '';
  if (!raw.trim()) return '';
  try {
    return normalizeHttpUrl(raw);
  } catch {
    return '';
  }
};

export const getEffectiveBackendUrl = (state) => getEnvBackendUrl() || state?.backendUrl || '';
export const getEffectiveFrontendUrl = (state) => getEnvFrontendUrl() || state?.frontendUrl || '';

const readRedisJson = async (key) => {
  const res = await fetch(`${REDIS_URL}/get/${key}`, {
    headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
  });
  if (!res.ok) {
    throw new Error(`Redis GET failed (${res.status})`);
  }
  const json = await res.json();
  return json.result ? JSON.parse(json.result) : null;
};

const writeRedisJson = async (key, value) => {
  const res = await fetch(`${REDIS_URL}/set/${key}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(JSON.stringify(value))
  });
  if (!res.ok) {
    throw new Error(`Failed to persist ${key} to Redis (${res.status})`);
  }
};

const mergeState = (raw) => ({
  ...DEFAULT_STATE,
  ...(raw || {}),
  modules: {
    ...DEFAULT_MODULES,
    ...(raw?.modules || {})
  }
});

const mergeTelemetry = (raw) => {
  const base = createDefaultTelemetry();
  return {
    startedAt: raw?.startedAt || base.startedAt,
    statusPolls: {
      ...base.statusPolls,
      ...(raw?.statusPolls || {}),
      recentSources: Array.isArray(raw?.statusPolls?.recentSources)
        ? raw.statusPolls.recentSources
        : []
    },
    gateway: {
      ...base.gateway,
      ...(raw?.gateway || {}),
      byModule: raw?.gateway?.byModule && typeof raw.gateway.byModule === 'object'
        ? raw.gateway.byModule
        : {},
      recentEvents: Array.isArray(raw?.gateway?.recentEvents)
        ? raw.gateway.recentEvents
        : []
    },
    lastProbe: raw?.lastProbe || null
  };
};

export const readState = async () => {
  if (REDIS_URL && REDIS_TOKEN) {
    try {
      const stored = await readRedisJson(STATE_REDIS_KEY);
      if (stored) return mergeState(stored);
    } catch (err) {
      console.error('Redis readState error:', err.message);
    }
    return mergeState(null);
  }

  try {
    const stateFile = getStateFile();
    if (!fs.existsSync(stateFile)) {
      const initial = mergeState(null);
      fs.writeFileSync(stateFile, JSON.stringify(initial, null, 2));
      return initial;
    }
    const raw = fs.readFileSync(stateFile, 'utf-8');
    return mergeState(JSON.parse(raw));
  } catch {
    return mergeState(null);
  }
};

export const writeState = async (newState) => {
  const normalized = mergeState(newState);
  if (REDIS_URL && REDIS_TOKEN) {
    await writeRedisJson(STATE_REDIS_KEY, normalized);
    return normalized;
  }
  fs.writeFileSync(getStateFile(), JSON.stringify(normalized, null, 2));
  return normalized;
};

export const readTelemetry = async () => {
  if (REDIS_URL && REDIS_TOKEN) {
    try {
      const stored = await readRedisJson(TELEMETRY_REDIS_KEY);
      if (stored) return mergeTelemetry(stored);
    } catch (err) {
      console.error('Redis readTelemetry error:', err.message);
    }
    return createDefaultTelemetry();
  }

  try {
    const telemetryFile = getTelemetryFile();
    if (!fs.existsSync(telemetryFile)) {
      return createDefaultTelemetry();
    }
    const raw = fs.readFileSync(telemetryFile, 'utf-8');
    return mergeTelemetry(JSON.parse(raw));
  } catch {
    return createDefaultTelemetry();
  }
};

export const writeTelemetry = async (telemetry) => {
  const normalized = mergeTelemetry(telemetry);
  if (REDIS_URL && REDIS_TOKEN) {
    await writeRedisJson(TELEMETRY_REDIS_KEY, normalized);
    return normalized;
  }
  fs.writeFileSync(getTelemetryFile(), JSON.stringify(normalized, null, 2));
  return normalized;
};
