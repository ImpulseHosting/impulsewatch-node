# @impulsewatch/sdk

Official zero-dependency TypeScript / Node.js 18+ SDK (`v1.1.0`) for **[ImpulseWatch](https://impulsewatch.io)** — the all-in-one platform uniting **5-region quorum uptime** (Post-Quantum mTLS 1.3), **Playwright Chrome synthetics**, **0-credit Live SRE Incident Diagnosis** ("What happened?" + "How to fix it"), **75-vendor Vendor Radar**, **Status Pages v2**, cron heartbeats, maintenance windows, AI Intelligence, and constant-time signed webhook verification with **zero per-seat tax**.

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

## License

MIT — Practical Objects, LLC dba Impulse Hosting.
