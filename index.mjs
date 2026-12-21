import { createHmac, timingSafeEqual } from "node:crypto";

export const DEFAULT_API_BASE_URL = "https://api.impulsewatch.io";
export const DEFAULT_HEARTBEAT_BASE_URL = "https://hb.impulsewatch.io";

export class ImpulseWatchError extends Error {
  constructor(message, status = 0, body = null) {
    super(message);
    this.name = "ImpulseWatchError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Compute an ImpulseWatch webhook signature ("sha256=<hex>") matching
 * internal/alert/channels.go (SignPayload).
 */
export function signWebhookPayload(secret, rawPayload) {
  if (!secret || typeof secret !== "string") {
    throw new TypeError("Webhook signing secret is required.");
  }
  const buf = Buffer.isBuffer(rawPayload)
    ? rawPayload
    : Buffer.from(String(rawPayload ?? ""), "utf8");
  const digest = createHmac("sha256", secret).update(buf).digest("hex");
  return `sha256=${digest}`;
}

/**
 * Verify an incoming `X-Impulse-Signature` header in constant time.
 */
export function verifyWebhookSignature(rawPayload, signatureHeader, secret) {
  if (
    !secret ||
    typeof secret !== "string" ||
    !signatureHeader ||
    typeof signatureHeader !== "string"
  ) {
    return false;
  }
  const expected = Buffer.from(signWebhookPayload(secret, rawPayload), "utf8");
  const actual = Buffer.from(signatureHeader.trim(), "utf8");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

/**
 * Generate a safe <script> tag for the ImpulseWatch cookie-free RUM beacon.
 */
export function rumScriptTag(siteKey, orgId) {
  const safeSite = encodeURIComponent(String(siteKey || "").trim());
  const safeOrg = String(orgId || "").trim().replace(/[^a-zA-Z0-9-]/g, "");
  return `<script defer src="https://cdn.impulsewatch.io/rum/beacon.min.js" data-site="${safeSite}" data-endpoint="https://${safeOrg}.telemetry.impulsewatch.io/v1/rum"></script>`;
}

/**
 * Generate a safe <script> tag for the ImpulseWatch live status badge & incident banner widget.
 */
export function statusWidgetTag(
  statusUrl,
  { mode = "badge", banner = "auto", theme = "auto", locale = undefined } = {},
) {
  const u = new URL(statusUrl);
  if (u.protocol !== "https:") {
    throw new TypeError("statusUrl must use https://");
  }
  const safeMode = /^(?:badge|banner-only|none)$/i.test(String(mode || "").trim())
    ? String(mode).trim().toLowerCase()
    : "badge";
  const safeBanner = /^(?:auto|always|off|false)$/i.test(String(banner || "").trim())
    ? String(banner).trim().toLowerCase()
    : "auto";
  const safeTheme = /^(?:auto|light|dark)$/i.test(String(theme || "").trim())
    ? String(theme).trim().toLowerCase()
    : "auto";
  const safeLocale =
    typeof locale === "string" && /^(?:auto|en|es|fr|de|pt|ja)$/i.test(locale.trim())
      ? locale.trim().toLowerCase()
      : "";
  const localeAttr = safeLocale ? ` data-locale="${safeLocale}"` : "";
  return `<script defer src="https://cdn.impulsewatch.io/widget.min.js" data-status-url="${u.origin}" data-mode="${safeMode}" data-banner="${safeBanner}" data-theme="${safeTheme}"${localeAttr}></script>`;
}

/**
 * Express / Connect / Node HTTP /healthz middleware returning structured service telemetry.
 * Raw exception messages are omitted from public responses by default (Mythos §5).
 */
export function healthzMiddleware(checks = {}, { exposeErrors = false } = {}) {
  return async (_req, res) => {
    const details = {};
    let healthy = true;
    for (const [name, fn] of Object.entries(checks)) {
      try {
        const ok = await fn();
        details[name] = ok === false ? "fail" : "ok";
        if (ok === false) healthy = false;
      } catch (err) {
        details[name] = exposeErrors && err instanceof Error ? err.message : "error";
        healthy = false;
      }
    }
    const payload = JSON.stringify({
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      checks: details,
    });
    res.statusCode = healthy ? 200 : 503;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(payload);
  };
}

function assertSafePathId(id, label = "id") {
  const clean = String(id || "").trim();
  if (!clean || !/^[a-zA-Z0-9._-]{1,128}$/.test(clean) || clean.includes("..")) {
    throw new TypeError(`Invalid ${label}`);
  }
  return encodeURIComponent(clean);
}

export class ImpulseWatch {
  constructor(options = {}) {
    this.apiKey = String(options.apiKey ?? process.env.IMPULSEWATCH_API_KEY ?? "").trim();
    this.baseUrl = String(options.baseUrl ?? DEFAULT_API_BASE_URL).replace(/\/+$/, "");
    this.heartbeatBaseUrl = String(
      options.heartbeatBaseUrl ?? DEFAULT_HEARTBEAT_BASE_URL,
    ).replace(/\/+$/, "");
    this.timeoutMs = Number(options.timeoutMs ?? 15000);
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof this.fetchImpl !== "function") {
      throw new Error("A Fetch API implementation is required (Node 18+ or options.fetch).");
    }
  }

  async request(method, path, body = undefined) {
    if (!this.apiKey) {
      throw new ImpulseWatchError(
        "ImpulseWatch API key is required (pass options.apiKey or set IMPULSEWATCH_API_KEY).",
      );
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers = {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: "application/json",
        "User-Agent": "impulsewatch-node-sdk/1.3.0",
      };
      const init = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
      }
      const res = await this.fetchImpl(`${this.baseUrl}${path}`, init);
      const text = await res.text();
      let parsed = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
      }
      if (!res.ok) {
        const msg =
          (parsed && typeof parsed === "object" && (parsed.error || parsed.message)) ||
          `ImpulseWatch API HTTP ${res.status}`;
        throw new ImpulseWatchError(String(msg), res.status, parsed);
      }
      return parsed;
    } finally {
      clearTimeout(timer);
    }
  }

  // --- Heartbeats & Cron Wrapping ---

  async pingHeartbeat(token, { status = "ok", durationMs = undefined, message = undefined } = {}) {
    const cleanToken = assertSafePathId(token, "heartbeat token");
    const rawStatus = String(status ?? "ok").trim().toLowerCase();
    let suffix = "";
    if (rawStatus === "fail" || rawStatus === "start" || rawStatus === "log") {
      suffix = `/${rawStatus}`;
    } else if (/^\d{1,3}$/.test(rawStatus)) {
      const code = Number(rawStatus);
      if (code >= 1 && code <= 255) {
        suffix = `/${code}`;
      }
    }
    const params = new URLSearchParams();
    if (typeof durationMs === "number" && Number.isFinite(durationMs)) {
      params.set("duration_ms", String(Math.max(0, Math.round(durationMs))));
    }
    const qs = params.toString();
    const url = `${this.heartbeatBaseUrl}/ping/${cleanToken}${suffix}${qs ? `?${qs}` : ""}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers = { "User-Agent": "impulsewatch-node-sdk/1.3.0" };
      const init = {
        method: "POST",
        headers,
        signal: controller.signal,
      };
      // Send optional failure/message details as plain text in POST body rather than URL query string (Mythos §5).
      if (message) {
        headers["Content-Type"] = "text/plain; charset=utf-8";
        init.body = String(message).slice(0, 200);
      }
      const res = await this.fetchImpl(url, init);
      if (!res.ok) {
        throw new ImpulseWatchError(`Heartbeat ping failed with HTTP ${res.status}`, res.status);
      }
      return { ok: true, status: res.status };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Wrap an async scheduled job or cron handler.
   * Automatically pings ImpulseWatch on successful completion (including duration_ms).
   * If `fn` throws, rethrows without sending a false-positive OK ping (or reports fail if reportFailure=true).
   */
  async wrapCron(token, fn, { reportFailure = false } = {}) {
    const started = Date.now();
    try {
      const result = await fn();
      await this.pingHeartbeat(token, { status: "ok", durationMs: Date.now() - started });
      return result;
    } catch (err) {
      if (reportFailure) {
        try {
          await this.pingHeartbeat(token, {
            status: "fail",
            durationMs: Date.now() - started,
            message: err instanceof Error ? err.message : "job failed",
          });
        } catch {
          // Never mask the original job error
        }
      }
      throw err;
    }
  }

  // --- Dashboard, Probe Locations & Telemetry ---

  getDashboardOverview(range = "7d") {
    return this.request("GET", `/v1/dashboard/overview?range=${encodeURIComponent(range)}`);
  }

  listLocations() {
    return this.request("GET", "/v1/locations");
  }

  // --- Monitors ---

  listMonitors() {
    return this.request("GET", "/v1/monitors");
  }

  getMonitor(monitorId) {
    return this.request("GET", `/v1/monitors/${assertSafePathId(monitorId, "monitorId")}`);
  }

  createMonitor(payload) {
    return this.request("POST", "/v1/monitors", payload);
  }

  updateMonitor(monitorId, payload) {
    return this.request("PATCH", `/v1/monitors/${assertSafePathId(monitorId, "monitorId")}`, payload);
  }

  deleteMonitor(monitorId) {
    return this.request("DELETE", `/v1/monitors/${assertSafePathId(monitorId, "monitorId")}`);
  }

  pauseMonitor(monitorId) {
    return this.request("POST", `/v1/monitors/${assertSafePathId(monitorId, "monitorId")}/pause`, {});
  }

  resumeMonitor(monitorId) {
    return this.request("POST", `/v1/monitors/${assertSafePathId(monitorId, "monitorId")}/resume`, {});
  }

  testMonitor(monitorId) {
    return this.request("POST", `/v1/monitors/${assertSafePathId(monitorId, "monitorId")}/test`, {});
  }

  getMonitorMetrics(monitorId, { range = "24h" } = {}) {
    return this.request(
      "GET",
      `/v1/monitors/${assertSafePathId(monitorId, "monitorId")}/metrics?range=${encodeURIComponent(range)}`,
    );
  }

  getMonitorSLA(monitorId) {
    return this.request("GET", `/v1/monitors/${assertSafePathId(monitorId, "monitorId")}/sla`);
  }

  // --- Incidents, Live SRE Diagnosis & Alerting ---

  listIncidents({ limit = 25 } = {}) {
    return this.request("GET", `/v1/incidents?limit=${Math.max(1, Math.min(200, Number(limit) || 25))}`);
  }

  diagnoseIncident(incidentId) {
    return this.request("GET", `/v1/incidents/${assertSafePathId(incidentId, "incidentId")}/diagnose`);
  }

  acknowledgeIncident(incidentId, note = "") {
    return this.request(
      "POST",
      `/v1/incidents/${assertSafePathId(incidentId, "incidentId")}/acknowledge`,
      note ? { note } : {},
    );
  }

  listAlertChannels() {
    return this.request("GET", "/v1/alert-channels");
  }

  listEscalationPolicies() {
    return this.request("GET", "/v1/escalation-policies");
  }

  // --- Status Pages & Maintenance Windows ---

  listStatusPages() {
    return this.request("GET", "/v1/status-pages");
  }

  listMaintenanceWindows() {
    return this.request("GET", "/v1/maintenance-windows");
  }

  createMaintenanceWindow({ name, title, startsAt, endsAt, monitorIds = [], message = "" }) {
    const windowName = String(name ?? title ?? "").trim();
    const payload = {
      name: windowName,
      starts_at: startsAt instanceof Date ? startsAt.toISOString() : startsAt,
      ends_at: endsAt instanceof Date ? endsAt.toISOString() : endsAt,
      monitor_ids: Array.isArray(monitorIds) ? monitorIds : [],
    };
    if (message) payload.message = message;
    return this.request("POST", "/v1/maintenance-windows", payload);
  }

  deleteMaintenanceWindow(windowId) {
    return this.request("DELETE", `/v1/maintenance-windows/${assertSafePathId(windowId, "windowId")}`);
  }

  // --- Audit & Reports ---

  listAuditLogs({ limit = 50, category = "", q = "", action = "" } = {}) {
    const qs = new URLSearchParams({ limit: String(Math.max(1, Math.min(200, Number(limit) || 50))) });
    const validCategories = new Set(["changes", "deletions", "incidents", "access", "auth"]);
    const cleanCategory = String(category || "").trim().toLowerCase();
    const cleanQ = String(q || "").trim();
    const legacyAction = String(action || "").trim();
    if (cleanCategory) {
      qs.set("category", cleanCategory);
    } else if (legacyAction && validCategories.has(legacyAction.toLowerCase())) {
      qs.set("category", legacyAction.toLowerCase());
    }
    if (cleanQ) {
      qs.set("q", cleanQ);
    } else if (legacyAction && !validCategories.has(legacyAction.toLowerCase())) {
      qs.set("q", legacyAction);
    }
    return this.request("GET", `/v1/audit-log?${qs.toString()}`);
  }

  listScheduledReports() {
    return this.request("GET", "/v1/scheduled-reports");
  }

  // --- AI Intelligence (Anomalies, Deploys, Root Cause Briefs & Setup Audits) ---

  getIntelligenceStatus() {
    return this.request("GET", "/v1/intelligence/status");
  }

  listAnomalies({ status = "open", kind = "", limit = 50 } = {}) {
    const qs = new URLSearchParams({
      status: String(status || "open"),
      limit: String(Math.max(1, Math.min(200, Number(limit) || 50))),
    });
    if (kind) qs.set("kind", String(kind));
    return this.request("GET", `/v1/anomalies?${qs.toString()}`);
  }

  listBriefs({ incidentId = "", anomalyId = "", deployId = "", limit = 25 } = {}) {
    const qs = new URLSearchParams({
      limit: String(Math.max(1, Math.min(100, Number(limit) || 25))),
    });
    if (incidentId) qs.set("incident_id", String(incidentId));
    if (anomalyId) qs.set("anomaly_id", String(anomalyId));
    if (deployId) qs.set("deploy_id", String(deployId));
    return this.request("GET", `/v1/intelligence/briefs?${qs.toString()}`);
  }

  analyze(payload = {}) {
    return this.request("POST", "/v1/intelligence/analyze", {
      trigger_source: "sdk_node",
      ...payload,
    });
  }

  recordDeploy(payload) {
    return this.request("POST", "/v1/deploys", payload);
  }

  auditSetup(payload) {
    return this.request("POST", "/v1/intelligence/audit-setup", {
      trigger_source: "sdk_node",
      ...payload,
    });
  }

  askPulse(payload) {
    return this.request("POST", "/v1/intelligence/copilot", payload);
  }

  // --- Server Monitoring Agents (Pro+) ---

  listAgents() {
    return this.request("GET", "/v1/agents");
  }

  // --- Database Monitoring (PostgreSQL, MySQL / MariaDB, Valkey / Redis) ---

  listDatabases() {
    return this.request("GET", "/v1/databases");
  }

  getDatabase(databaseId, { range = "24h" } = {}) {
    const allowed = new Set(["6h", "24h", "7d", "30d"]);
    const cleanRange = allowed.has(range) ? range : "24h";
    return this.request(
      "GET",
      `/v1/databases/${assertSafePathId(databaseId, "databaseId")}?range=${encodeURIComponent(cleanRange)}`,
    );
  }

  testDatabaseConnection(payload) {
    return this.request("POST", "/v1/databases/test", payload);
  }

  createDatabase(payload) {
    return this.request("POST", "/v1/databases", payload);
  }

  updateDatabase(databaseId, payload) {
    return this.request("PATCH", `/v1/databases/${assertSafePathId(databaseId, "databaseId")}`, payload);
  }

  deleteDatabase(databaseId) {
    return this.request("DELETE", `/v1/databases/${assertSafePathId(databaseId, "databaseId")}`);
  }

  pollDatabase(databaseId) {
    return this.request("POST", `/v1/databases/${assertSafePathId(databaseId, "databaseId")}/poll`, {});
  }

  runDatabaseCommand(databaseId, payload) {
    return this.request("POST", `/v1/databases/${assertSafePathId(databaseId, "databaseId")}/psql`, payload);
  }

  // --- Vendor Radar (75/75 Live-Verified External Dependencies) ---

  listVendorCatalog() {
    return this.request("GET", "/v1/vendor-radar/catalog");
  }

  listVendorMonitors() {
    return this.request("GET", "/v1/vendor-radar/monitors");
  }

  createVendorMonitor(payload) {
    return this.request("POST", "/v1/vendor-radar/monitors", payload);
  }

  deleteVendorMonitor(vendorMonitorId) {
    return this.request("DELETE", `/v1/vendor-radar/monitors/${assertSafePathId(vendorMonitorId, "vendorMonitorId")}`);
  }

  listVendorEvents({ limit = 25 } = {}) {
    return this.request("GET", `/v1/vendor-radar/events?limit=${Math.max(1, Math.min(200, Number(limit) || 25))}`);
  }

  getVendorSuggestions() {
    return this.request("GET", "/v1/vendor-radar/suggestions");
  }

  listVendorEarlyWarnings() {
    return this.request("GET", "/v1/vendor-radar/early-warnings");
  }

  // --- Chrome Synthetics (Playwright Headless Chromium) ---

  listSynthetics() {
    return this.request("GET", "/v1/synthetics");
  }

  createSynthetic(payload) {
    return this.request("POST", "/v1/synthetics", payload);
  }

  listSyntheticRuns({ limit = 25 } = {}) {
    return this.request("GET", `/v1/synthetics/runs?limit=${Math.max(1, Math.min(100, Number(limit) || 25))}`);
  }

  triggerSyntheticRun(syntheticId) {
    return this.request("POST", `/v1/synthetics/${assertSafePathId(syntheticId, "syntheticId")}/run`, {});
  }

  // --- Cookie-Free Real User Monitoring (RUM) ---

  listRumSites() {
    return this.request("GET", "/v1/rum/sites");
  }

  getRumSummary(siteId, { range = "7d" } = {}) {
    return this.request("GET", `/v1/rum/sites/${assertSafePathId(siteId, "siteId")}/summary?range=${encodeURIComponent(range)}`);
  }

  // --- Monitor Groups ---

  listGroups() {
    return this.request("GET", "/v1/groups");
  }

  createGroup(payload) {
    return this.request("POST", "/v1/groups", payload);
  }

  deleteGroup(groupId) {
    return this.request("DELETE", `/v1/groups/${assertSafePathId(groupId, "groupId")}`);
  }
}

export const webhooks = {
  sign: signWebhookPayload,
  verify: verifyWebhookSignature,
};
