# @impulsewatch/sdk

Official zero-dependency TypeScript / Node.js 18+ SDK (`v1.3.0`) for **[ImpulseWatch](https://impulsewatch.io)** — full-platform parity covering **5-region quorum uptime & probe locations**, **PostgreSQL/MySQL/Valkey database monitoring**, **Playwright Chrome synthetics**, **0-credit Live SRE Incident Diagnosis**, **75-vendor Vendor Radar**, **cookie-free RUM**, **Status Pages v2**, **Monitor Groups**, cron heartbeats, maintenance windows, Pulse & AI Intelligence, and constant-time signed webhook verification with **zero per-seat tax**.

**Links:** [Homepage](https://impulsewatch.io) · [Pricing](https://impulsewatch.io/pricing) · [Docs](https://docs.impulsewatch.io) ([SDK Reference](https://docs.impulsewatch.io/developers/sdks)) · [llms.txt](https://impulsewatch.io/llms.txt)

## Install

```bash
npm install @impulsewatch/sdk
```

## Quick Start

```js
import {
  ImpulseWatch,
  verifyWebhookSignature,
  healthzMiddleware,
  statusWidgetTag,
} from "@impulsewatch/sdk";

const watch = new ImpulseWatch(); // reads IMPULSEWATCH_API_KEY

// 1. Wrap any scheduled job — pings hb.impulsewatch.io (and /fail on error when reportFailure=true)
await watch.wrapCron(process.env.NIGHTLY_HB_TOKEN, async () => {
  await runBillingReconciliation();
}, { reportFailure: true });

// 2. Verify incoming X-Impulse-Signature webhooks in constant time
const valid = verifyWebhookSignature(rawBody, req.headers["x-impulse-signature"], secret);

// 3. Query live fleet availability & incidents
const overview = await watch.getDashboardOverview("7d");
```

## AI Intelligence Methods (6)

- `watch.getIntelligenceStatus()` — Inspect AI trial/monthly brief allowances and AI Data Terms status
- `watch.listAnomalies({ status, kind, limit })` — List Stage 1 statistical anomalies & TLS/DNS/header drifts
- `watch.listBriefs({ incidentId, anomalyId, deployId, limit })` — Retrieve structured AI root cause briefs & setup audits
- `watch.analyze({ incident_id, anomaly_id, monitor_id, deploy_id, notes, force_refresh })` — Trigger AI root cause analysis
- `watch.recordDeploy({ service, environment, commit_sha, changed_files, diff_summary, monitor_ids })` — Record a release marker
- `watch.auditSetup({ monitor_id, config_kind, filename, content, notes })` — Audit runtime/infrastructure configs against live telemetry
- `watch.askPulse({ message, model_profile, experience_mode, cache_key, bypass_cache, ephemeral })` — Query ImpulseWatch Pulse with optional dual-layer fingerprint caching

## Database Monitoring Methods (8) & Server Agents

- `watch.listDatabases()` — List monitored PostgreSQL, MySQL/MariaDB, and Valkey/Redis databases, quota, and collector allowlist IPs
- `watch.getDatabase(id, { range })` — Fetch live telemetry snapshot, applied optimizations, dismissed/resurfaced slow queries, and `6h|24h|7d|30d` trends
- `watch.testDatabaseConnection({ engine, dsn })` — Validate TLS connectivity without persisting credentials
- `watch.createDatabase({ name, engine, collection_mode, dsn, alert_preset, alert_rules })` — Register a database monitor (`standard` / `intermediate` / `full` preset)
- `watch.updateDatabase(id, { alert_preset, alert_rules, replace_dismissed_queries, paused })` — Update Warning/Critical thresholds, applied optimizations, or dismissed queries
- `watch.pollDatabase(id)` — Trigger an immediate Remote TLS telemetry poll
- `watch.runDatabaseCommand(id, { command, read_only })` — Execute zero-PII read-only diagnostics (`\di`, `SHOW PROCESSLIST`, `MEMORY DOCTOR`, `LATENCY DOCTOR`) or Admin DDL / query-stats reset
- `watch.deleteDatabase(id)` — Remove a monitored database
- `watch.listAgents()` — List enrolled Linux Server Monitoring Agents and Pro+ quota state

## License

MIT — Practical Objects, LLC dba Impulse Hosting.
