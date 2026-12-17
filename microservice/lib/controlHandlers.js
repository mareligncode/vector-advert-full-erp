import {
  isSecretConfigured,
  readJsonBody,
  sendJson,
  setControlCorsHeaders,
  verifyControlRequest
} from './auth.js';
import {
  getEffectiveBackendUrl,
  getEffectiveFrontendUrl,
  getEnvBackendUrl,
  getEnvFrontendUrl,
  getStorageMode,
  MODULE_KEYS,
  normalizeHttpUrl,
  readState,
  readTelemetry,
  writeState
} from './store.js';
import { recordStatusPoll, runActiveProbe } from './telemetry.js';

const handleOptions = (req, res, methods) => {
  setControlCorsHeaders(res, methods);
  if (typeof res.status === 'function') {
    res.status(204).end();
    return true;
  }
  res.writeHead(204);
  res.end();
  return true;
};

export const handleControlStatus = async (req, res) => {
  if (req.method === 'OPTIONS') return handleOptions(req, res, 'GET, OPTIONS');
  if (req.method !== 'GET') {
    return sendJson(res, 405, { success: false, message: 'Method Not Allowed' }, 'GET, OPTIONS');
  }

  await recordStatusPoll(req);
  const state = await readState();

  return sendJson(
    res,
    200,
    {
      success: true,
      systemEnabled: Boolean(state.systemEnabled),
      message: state.message,
      updatedAt: state.updatedAt,
      modules: state.modules
    },
    'GET, OPTIONS'
  );
};

export const handleControlToggle = async (req, res) => {
  if (req.method === 'OPTIONS') return handleOptions(req, res, 'POST, OPTIONS');
  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, message: 'Method Not Allowed' }, 'POST, OPTIONS');
  }

  const auth = verifyControlRequest(req);
  if (!auth.ok) {
    return sendJson(res, auth.statusCode, { success: false, message: auth.message }, 'POST, OPTIONS');
  }

  try {
    const parsed = await readJsonBody(req);
    const current = await readState();

    const hasExplicitField =
      typeof parsed.systemEnabled === 'boolean' ||
      typeof parsed.message === 'string' ||
      (parsed.modules && typeof parsed.modules === 'object') ||
      typeof parsed.backendUrl === 'string' ||
      typeof parsed.frontendUrl === 'string';

    const nextEnabled =
      typeof parsed.systemEnabled === 'boolean'
        ? parsed.systemEnabled
        : hasExplicitField
        ? current.systemEnabled
        : !current.systemEnabled;

    const nextModules = { ...current.modules };
    if (parsed.modules && typeof parsed.modules === 'object') {
      for (const key of MODULE_KEYS) {
        if (typeof parsed.modules[key] === 'boolean') {
          nextModules[key] = parsed.modules[key];
        }
      }
    }

    const nextBackendUrl =
      typeof parsed.backendUrl === 'string'
        ? normalizeHttpUrl(parsed.backendUrl)
        : current.backendUrl;

    const nextFrontendUrl =
      typeof parsed.frontendUrl === 'string'
        ? normalizeHttpUrl(parsed.frontendUrl)
        : current.frontendUrl;

    const nextState = await writeState({
      systemEnabled: nextEnabled,
      message:
        typeof parsed.message === 'string' && parsed.message.trim()
          ? parsed.message.trim()
          : current.message,
      backendUrl: nextBackendUrl,
      frontendUrl: nextFrontendUrl,
      modules: nextModules,
      updatedAt: new Date().toISOString()
    });

    return sendJson(
      res,
      200,
      {
        success: true,
        ...nextState,
        effectiveBackendUrl: getEffectiveBackendUrl(nextState),
        effectiveFrontendUrl: getEffectiveFrontendUrl(nextState),
        envLockedBackend: Boolean(getEnvBackendUrl()),
        envLockedFrontend: Boolean(getEnvFrontendUrl())
      },
      'POST, OPTIONS'
    );
  } catch (err) {
    return sendJson(
      res,
      400,
      { success: false, message: err.message || 'Invalid request' },
      'POST, OPTIONS'
    );
  }
};

const computeOverallHealth = (state, telemetry, pollAgeSeconds) => {
  if (telemetry.lastProbe?.bypassDetected) return 'BYPASS_DETECTED';
  if (!state.systemEnabled) return 'PAUSED';
  if (telemetry.lastProbe?.status === 'UNREACHABLE') return 'BACKEND_DOWN';
  if (telemetry.lastProbe?.status === 'ONLINE') return 'ONLINE';
  if (pollAgeSeconds !== null && pollAgeSeconds <= 60) return 'POLLING_ACTIVE';
  if (telemetry.gateway.totalRequests > 0) return 'GATEWAY_ACTIVE';
  return 'WAITING';
};

export const handleControlMonitor = async (req, res) => {
  if (req.method === 'OPTIONS') return handleOptions(req, res, 'GET, OPTIONS');
  if (req.method !== 'GET') {
    return sendJson(res, 405, { success: false, message: 'Method Not Allowed' }, 'GET, OPTIONS');
  }

  const auth = verifyControlRequest(req);
  if (!auth.ok) {
    return sendJson(res, auth.statusCode, { success: false, message: auth.message }, 'GET, OPTIONS');
  }

  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const shouldProbe = parsedUrl.searchParams.get('probe') === '1';

  const state = await readState();
  const effectiveBackendUrl = getEffectiveBackendUrl(state);
  const effectiveFrontendUrl = getEffectiveFrontendUrl(state);

  let telemetry = await readTelemetry();
  if (shouldProbe || (!telemetry.lastProbe && effectiveBackendUrl)) {
    await runActiveProbe(state);
    telemetry = await readTelemetry();
  }

  const lastPollMs = telemetry.statusPolls?.lastAt
    ? new Date(telemetry.statusPolls.lastAt).getTime()
    : null;
  const pollAgeSeconds = lastPollMs ? Math.max(0, Math.round((Date.now() - lastPollMs) / 1000)) : null;

  return sendJson(
    res,
    200,
    {
      success: true,
      state,
      config: {
        effectiveBackendUrl,
        effectiveFrontendUrl,
        envLockedBackend: Boolean(getEnvBackendUrl()),
        envLockedFrontend: Boolean(getEnvFrontendUrl()),
        gatewaySecretActive: Boolean(process.env.GATEWAY_SHARED_SECRET)
      },
      security: {
        usingDefaultSecret: !isSecretConfigured(),
        requireControlSecret: process.env.REQUIRE_CONTROL_SECRET === 'true',
        storageMode: getStorageMode()
      },
      health: {
        overall: computeOverallHealth(state, telemetry, pollAgeSeconds),
        pollAgeSeconds
      },
      telemetry
    },
    'GET, OPTIONS'
  );
};

export const handleControlProbe = async (req, res) => {
  if (req.method === 'OPTIONS') return handleOptions(req, res, 'POST, OPTIONS');
  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, message: 'Method Not Allowed' }, 'POST, OPTIONS');
  }

  const auth = verifyControlRequest(req);
  if (!auth.ok) {
    return sendJson(res, auth.statusCode, { success: false, message: auth.message }, 'POST, OPTIONS');
  }

  const state = await readState();
  const probe = await runActiveProbe(state);
  return sendJson(res, 200, { success: true, probe }, 'POST, OPTIONS');
};
