# @impulsewatch/sdk

Official zero-dependency TypeScript / Node.js 18+ SDK for **ImpulseWatch** — 5-region quorum uptime monitoring, cron heartbeats, maintenance windows, AI Intelligence, and signed webhook verification.

Docs: https://docs.impulsewatch.io/developers/sdks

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

## License

MIT — Practical Objects, LLC dba Impulse Hosting.
