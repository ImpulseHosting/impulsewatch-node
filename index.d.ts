export const DEFAULT_API_BASE_URL: string;
export const DEFAULT_HEARTBEAT_BASE_URL: string;

export class ImpulseWatchError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status?: number, body?: unknown);
}

export interface ImpulseWatchOptions {
  apiKey?: string;
  baseUrl?: string;
  heartbeatBaseUrl?: string;
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
}

export interface PingHeartbeatOptions {
  status?: "ok" | "fail" | "start" | "log" | number;
  durationMs?: number;
  message?: string;
}

export interface CreateMaintenanceWindowInput {
  name?: string;
  /** @deprecated Use `name` instead. */
  title?: string;
  startsAt: string | Date;
  endsAt: string | Date;
  monitorIds?: string[];
  message?: string;
}

export function signWebhookPayload(secret: string, rawPayload: string | Buffer): string;
export function verifyWebhookSignature(
  rawPayload: string | Buffer,
  signatureHeader: string,
  secret: string,
): boolean;
export function rumScriptTag(siteKey: string, orgId: string): string;
export function statusWidgetTag(
  statusUrl: string,
  options?: {
    mode?: "badge" | "banner-only" | "none";
    banner?: "auto" | "always" | "off" | "false";
    theme?: "auto" | "light" | "dark";
    locale?: "auto" | "en" | "es" | "fr" | "de" | "pt" | "ja";
  },
): string;
export function healthzMiddleware(
  checks?: Record<string, () => boolean | Promise<boolean>>,
  options?: { exposeErrors?: boolean },
): (req: unknown, res: { statusCode: number; setHeader(k: string, v: string): void; end(b: string): void }) => Promise<void>;

export const webhooks: {
  sign: typeof signWebhookPayload;
  verify: typeof verifyWebhookSignature;
};

export class ImpulseWatch {
  constructor(options?: ImpulseWatchOptions);
  request<T = any>(method: string, path: string, body?: unknown): Promise<T>;
  pingHeartbeat(token: string, options?: PingHeartbeatOptions): Promise<{ ok: boolean; status: number }>;
  wrapCron<T>(token: string, fn: () => Promise<T> | T, options?: { reportFailure?: boolean }): Promise<T>;
  getDashboardOverview(range?: "24h" | "7d" | "30d" | "90d"): Promise<any>;
  listLocations(): Promise<any>;
  listMonitors(): Promise<any>;
  getMonitor(monitorId: string): Promise<any>;
  createMonitor(payload: Record<string, unknown>): Promise<any>;
  updateMonitor(monitorId: string, payload: Record<string, unknown>): Promise<any>;
  deleteMonitor(monitorId: string): Promise<any>;
  pauseMonitor(monitorId: string): Promise<any>;
  resumeMonitor(monitorId: string): Promise<any>;
  testMonitor(monitorId: string): Promise<any>;
  getMonitorMetrics(monitorId: string, options?: { range?: "1h" | "6h" | "24h" | "7d" | "30d" }): Promise<any>;
  getMonitorSLA(monitorId: string): Promise<any>;
  listIncidents(options?: { limit?: number }): Promise<any>;
  diagnoseIncident(incidentId: string): Promise<any>;
  acknowledgeIncident(incidentId: string, note?: string): Promise<any>;
  listAlertChannels(): Promise<any>;
  listEscalationPolicies(): Promise<any>;
  listStatusPages(): Promise<any>;
  listMaintenanceWindows(): Promise<any>;
  createMaintenanceWindow(input: CreateMaintenanceWindowInput): Promise<any>;
  deleteMaintenanceWindow(windowId: string): Promise<any>;
  listAuditLogs(options?: { limit?: number; category?: string; q?: string; action?: string }): Promise<any>;
  listScheduledReports(): Promise<any>;
  getIntelligenceStatus(): Promise<any>;
  listAnomalies(options?: { status?: string; kind?: string; limit?: number }): Promise<any>;
  listBriefs(options?: { incidentId?: string; anomalyId?: string; deployId?: string; limit?: number }): Promise<any>;
  analyze(payload?: Record<string, any>): Promise<any>;
  recordDeploy(payload: Record<string, any>): Promise<any>;
  auditSetup(payload: Record<string, any>): Promise<any>;
  askPulse(payload: {
    message: string;
    thread_id?: string;
    current_tab?: string;
    experience_mode?: "guided" | "builder" | "pro" | "agency";
    model_profile?: "fast" | "balanced" | "deep";
    teach_mode?: boolean;
    cache_key?: string;
    bypass_cache?: boolean;
    ephemeral?: boolean;
  }): Promise<any>;
  listAgents(): Promise<any>;
  listDatabases(): Promise<any>;
  getDatabase(databaseId: string, options?: { range?: "6h" | "24h" | "7d" | "30d" }): Promise<any>;
  testDatabaseConnection(payload: { engine?: "postgres" | "mysql" | "valkey"; dsn: string }): Promise<any>;
  createDatabase(payload: {
    name: string;
    engine?: "postgres" | "mysql" | "valkey";
    collection_mode?: "remote_tls" | "agent_push";
    dsn?: string;
    interval_sec?: number;
    alert_preset?: "standard" | "intermediate" | "full";
    alert_rules?: Record<string, any>;
  }): Promise<any>;
  updateDatabase(databaseId: string, payload: Record<string, any>): Promise<any>;
  deleteDatabase(databaseId: string): Promise<any>;
  pollDatabase(databaseId: string): Promise<any>;
  runDatabaseCommand(
    databaseId: string,
    payload: {
      command: string;
      read_only?: boolean;
      admin_username?: string;
      admin_password?: string;
      admin_dsn?: string;
    },
  ): Promise<any>;
  listVendorCatalog(): Promise<any>;
  listVendorMonitors(): Promise<any>;
  createVendorMonitor(payload: Record<string, any>): Promise<any>;
  deleteVendorMonitor(vendorMonitorId: string): Promise<any>;
  listVendorEvents(options?: { limit?: number }): Promise<any>;
  getVendorSuggestions(): Promise<any>;
  listVendorEarlyWarnings(): Promise<any>;
  listSynthetics(): Promise<any>;
  createSynthetic(payload: Record<string, any>): Promise<any>;
  listSyntheticRuns(options?: { limit?: number }): Promise<any>;
  triggerSyntheticRun(syntheticId: string): Promise<any>;
  listRumSites(): Promise<any>;
  getRumSummary(siteId: string, options?: { range?: "24h" | "7d" | "30d" }): Promise<any>;
  listGroups(): Promise<any>;
  createGroup(payload: Record<string, any>): Promise<any>;
  deleteGroup(groupId: string): Promise<any>;
}
