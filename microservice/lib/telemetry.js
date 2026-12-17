import { getClientIp } from './auth.js';
import {
  getEffectiveBackendUrl,
  getEffectiveFrontendUrl,
  readTelemetry,
  writeTelemetry
} from './store.js';

const MODULE_PREFIXES = [
  { prefix: '/api/auth', module: 'auth' },
  { prefix: '/api/employees', module: 'hr' },
  { prefix: '/api/attendance', module: 'hr' },
  { prefix: '/api/overtime', module: 'hr' },
  { prefix: '/api/field-visits', module: 'hr' },
  { prefix: '/api/leave', module: 'hr' },
  { prefix: '/api/recruitment', module: 'hr' },
  { prefix: '/api/internships', module: 'hr' },
  { prefix: '/api/clearances', module: 'hr' },
  { prefix: '/api/professional-upgrades', module: 'hr' },
  { prefix: '/api/trainings', module: 'hr' },
  { prefix: '/api/plans', module: 'hr' },
  { prefix: '/api/payroll', module: 'hr' },
  { prefix: '/api/evidence', module: 'hr' },
  { prefix: '/api/inventory', module: 'inventory' },
  { prefix: '/api/grv', module: 'inventory' },
  { prefix: '/api/store-requests', module: 'inventory' },
  { prefix: '/api/procurement', module: 'inventory' },
  { prefix: '/api/supplier-credits', module: 'inventory' },
  { prefix: '/api/purchaser-extras', module: 'inventory' },
  { prefix: '/api/crm', module: 'crm' },
  { prefix: '/api/leads', module: 'crm' },
  { prefix: '/api/clients', module: 'crm' },
  { prefix: '/api/follow-ups', module: 'crm' },
  { prefix: '/api/site-surveys', module: 'crm' },
  { prefix: '/api/orders-design', module: 'orders' },
  { prefix: '/api/client-orders', module: 'orders' },
  { prefix: '/api/design-tasks', module: 'orders' },
  { prefix: '/api/design-proofs', module: 'orders' },
  { prefix: '/api/billing-credit', module: 'billing' },
  { prefix: '/api/invoices', module: 'billing' },
  { prefix: '/api/payment-collections', module: 'billing' },
  { prefix: '/api/customer-credit', module: 'billing' },
  { prefix: '/api/customer-feedback', module: 'billing' },
  { prefix: '/api/customer-complaints', module: 'billing' },
  { prefix: '/api/warranty-claims', module: 'billing' },
  { prefix: '/api/production', module: 'production' },
  { prefix: '/api/job-orders', module: 'production' },
  { prefix: '/api/production-machines', module: 'production' },
  { prefix: '/api/production-requests', module: 'production' },
  { prefix: '/api/production-wastage', module: 'production' },
  { prefix: '/api/staff-returns', module: 'production' },
  { prefix: '/api/site-installations', module: 'production' },
  { prefix: '/api/machine-maintenance', module: 'production' },
  { prefix: '/api/machine-repairs', module: 'production' },
  { prefix: '/api/marketing', module: 'marketing' }
];

const MAX_RECENT_EVENTS = 40;
const MAX_POLL_SOURCES = 12;

export const classifyModule = (pathname) => {
  const clean = String(pathname || '').toLowerCase();
  for (const entry of MODULE_PREFIXES) {
    if (clean === entry.prefix || clean.startsWith(`${entry.prefix}/`)) {
      return entry.module;
    }
  }
  return 'core';
};

export const recordStatusPoll = async (req) => {
  try {
    const telemetry = await readTelemetry();
    const now = new Date().toISOString();
    const ip = getClientIp(req);
    const userAgent = String(req.headers['user-agent'] || 'unknown').slice(0, 120);

    telemetry.statusPolls.total += 1;
    telemetry.statusPolls.lastAt = now;
    telemetry.statusPolls.lastIp = ip;
    telemetry.statusPolls.lastUserAgent = userAgent;

    const existing = telemetry.statusPolls.recentSources.find(
      (src) => src.ip === ip && src.userAgent === userAgent
    );
    if (existing) {
      existing.count += 1;
      existing.lastSeenAt = now;
    } else {
      telemetry.statusPolls.recentSources.unshift({
        ip,
        userAgent,
        count: 1,
        firstSeenAt: now,
        lastSeenAt: now
      });
    }

    telemetry.statusPolls.recentSources.sort(
      (a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime()
    );
    telemetry.statusPolls.recentSources = telemetry.statusPolls.recentSources.slice(0, MAX_POLL_SOURCES);

    await writeTelemetry(telemetry);
  } catch (err) {
    console.error('recordStatusPoll error:', err.message);
  }
};

export const recordGatewayEvent = async ({
  method,
  pathname,
  moduleName,
  statusCode,
  durationMs,
  blocked,
  upstreamFailure,
  clientIp
}) => {
  try {
    const telemetry = await readTelemetry();
    const gw = telemetry.gateway;
    const now = new Date().toISOString();

    gw.totalRequests += 1;
    gw.lastRequestAt = now;
    if (blocked) {
      gw.blockedRequests += 1;
    } else {
      gw.allowedRequests += 1;
    }
    if (upstreamFailure) {
      gw.upstreamFailures += 1;
    }
    if (statusCode >= 400 && statusCode < 500) {
      gw.error4xx += 1;
    } else if (statusCode >= 500 && !blocked) {
      gw.error5xx += 1;
    }

    const safeDuration = Number.isFinite(durationMs) ? Math.max(0, Math.round(durationMs)) : 0;
    gw.totalLatencyMs += safeDuration;
    gw.avgLatencyMs = Math.round(gw.totalLatencyMs / gw.totalRequests);

    const modKey = moduleName || 'core';
    if (!gw.byModule[modKey]) {
      gw.byModule[modKey] = {
        total: 0,
        blocked: 0,
        errors: 0,
        lastAt: null,
        avgLatencyMs: 0,
        _totalLatencyMs: 0
      };
    }
    const modStats = gw.byModule[modKey];
    modStats.total += 1;
    modStats.lastAt = now;
    if (blocked) modStats.blocked += 1;
    if (statusCode >= 400 && !blocked) modStats.errors += 1;
    modStats._totalLatencyMs = (modStats._totalLatencyMs || 0) + safeDuration;
    modStats.avgLatencyMs = Math.round(modStats._totalLatencyMs / modStats.total);

    gw.recentEvents.unshift({
      at: now,
      method,
      path: pathname,
      module: modKey,
      statusCode,
      durationMs: safeDuration,
      blocked: Boolean(blocked),
      upstreamFailure: Boolean(upstreamFailure),
      ip: clientIp || 'unknown'
    });
    gw.recentEvents = gw.recentEvents.slice(0, MAX_RECENT_EVENTS);

    await writeTelemetry(telemetry);
  } catch (err) {
    console.error('recordGatewayEvent error:', err.message);
  }
};

const fetchWithTimeout = async (url, timeoutMs = 4500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'x-control-probe': '1' }
    });
    const latencyMs = Date.now() - startedAt;
    const contentType = response.headers.get('content-type') || '';
    let body = null;
    if (contentType.includes('application/json')) {
      try {
        body = await response.json();
      } catch {
        body = null;
      }
    }
    return { ok: true, status: response.status, latencyMs, body };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - startedAt,
      error: err.name === 'AbortError' ? 'Probe timed out' : err.message
    };
  } finally {
    clearTimeout(timer);
  }
};

export const runActiveProbe = async (state) => {
  const backendUrl = getEffectiveBackendUrl(state);
  const frontendUrl = getEffectiveFrontendUrl(state);
  const checkedAt = new Date().toISOString();

  const probe = {
    checkedAt,
    backendUrl: backendUrl || null,
    frontendUrl: frontendUrl || null,
    status: 'UNCONFIGURED',
    backendReachable: false,
    backendRootStatus: null,
    backendLatencyMs: null,
    backendVersion: null,
    gateStatus: 'UNKNOWN',
    bypassDetected: false,
    frontendReachable: null,
    frontendStatus: null,
    frontendLatencyMs: null,
    details: ''
  };

  if (backendUrl) {
    const rootProbe = await fetchWithTimeout(`${backendUrl}/`);
    probe.backendLatencyMs = rootProbe.latencyMs;

    if (!rootProbe.ok) {
      probe.status = 'UNREACHABLE';
      probe.details = `Backend root probe failed: ${rootProbe.error}`;
    } else {
      probe.backendReachable = true;
      probe.backendRootStatus = rootProbe.status;
      probe.backendVersion = rootProbe.body?.version || null;

      // Probe /api/auth/me without auth token to verify whether backend enforces the control gate
      const apiProbe = await fetchWithTimeout(`${backendUrl}/api/auth/me`);
      const apiPaused =
        apiProbe.status === 503 && apiProbe.body?.code === 'SYSTEM_PAUSED';

      if (!state.systemEnabled) {
        if (apiPaused) {
          probe.status = 'PAUSED_VERIFIED';
          probe.gateStatus = 'ENFORCED';
          probe.bypassDetected = false;
          probe.details = 'System is paused and backend API returned 503 SYSTEM_PAUSED.';
        } else if (apiProbe.ok) {
          probe.status = 'BYPASS_DETECTED';
          probe.gateStatus = 'BYPASSED';
          probe.bypassDetected = true;
          probe.details = `WARNING: System is paused, but ${backendUrl}/api/auth/me returned HTTP ${apiProbe.status} instead of 503 SYSTEM_PAUSED. Direct backend gate may have been removed or bypassed; enforce traffic through the gateway!`;
        } else {
          probe.status = 'UNREACHABLE';
          probe.details = `Backend API probe failed: ${apiProbe.error}`;
        }
      } else {
        if (apiPaused) {
          probe.status = 'DEGRADED';
          probe.gateStatus = 'STALE_PAUSE';
          probe.details =
            'Control state is LIVE, but backend /api/auth/me still returned 503 SYSTEM_PAUSED (check backend cache TTL or URL).';
        } else if (apiProbe.ok) {
          probe.status = 'ONLINE';
          probe.gateStatus = 'READY';
          probe.details = `Backend online (HTTP ${rootProbe.status}) and API auth gate responding (HTTP ${apiProbe.status}).`;
        } else {
          probe.status = 'DEGRADED';
          probe.details = `Backend root responded, but /api/auth/me failed: ${apiProbe.error}`;
        }
      }
    }
  } else {
    probe.details =
      'No Backend URL configured yet. Set ERP_BACKEND_URL or enter Backend URL in the dashboard to enable gateway proxying and active health/bypass probing.';
  }

  if (frontendUrl) {
    const feProbe = await fetchWithTimeout(`${frontendUrl}/`);
    probe.frontendReachable = feProbe.ok && feProbe.status < 500;
    probe.frontendStatus = feProbe.status || null;
    probe.frontendLatencyMs = feProbe.latencyMs;
  }

  try {
    const telemetry = await readTelemetry();
    telemetry.lastProbe = probe;
    await writeTelemetry(telemetry);
  } catch (err) {
    console.error('Failed to persist probe result:', err.message);
  }

  return probe;
};
