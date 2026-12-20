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
  listMonitors(): Promise<any>;
  getMonitor(monitorId: string): Promise<any>;
  createMonitor(payload: Record<string, unknown>): Promise<any>;
  updateMonitor(monitorId: string, payload: Record<string, unknown>): Promise<any>;
  deleteMonitor(monitorId: string): Promise<any>;
  pauseMonitor(monitorId: string): Promise<any>;
  resumeMonitor(monitorId: string): Promise<any>;
  listIncidents(options?: { limit?: number }): Promise<any>;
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
}
