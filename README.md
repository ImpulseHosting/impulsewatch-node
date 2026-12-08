# @impulsewatch/sdk

Official zero-dependency TypeScript / Node.js 18+ SDK for **ImpulseWatch** — 5-region quorum uptime monitoring, cron heartbeats, maintenance windows, and signed webhook verification.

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

// 1. Wrap any scheduled job — pings hb.impulsewatch.io with duration_ms on success
await watch.wrapCron(process.env.NIGHTLY_HB_TOKEN, async () => {
  await runBillingReconciliation();
});

// 2. Verify incoming X-Impulse-Signature webhooks in constant time
const valid = verifyWebhookSignature(rawBody, req.headers["x-impulse-signature"], secret);

// 3. Query live fleet availability & incidents
const overview = await watch.getDashboardOverview("7d");
```

## License

MIT — Practical Objects, LLC dba Impulse Hosting.
