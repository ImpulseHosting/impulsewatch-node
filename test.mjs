import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ImpulseWatch,
  ImpulseWatchError,
  healthzMiddleware,
  rumScriptTag,
  signWebhookPayload,
  statusWidgetTag,
  verifyWebhookSignature,
} from "./index.mjs";

describe("@impulsewatch/sdk (Node.js)", () => {
  it("signs and verifies X-Impulse-Signature in constant time", () => {
    const payload = JSON.stringify({ event: "incident.opened", monitor: "API" });
    const sig = signWebhookPayload("whsec_unit_test", payload);
    assert.ok(sig.startsWith("sha256="));
    assert.equal(verifyWebhookSignature(payload, sig, "whsec_unit_test"), true);
    assert.equal(verifyWebhookSignature(payload, sig, "wrong_secret"), false);
    assert.equal(verifyWebhookSignature(payload + " ", sig, "whsec_unit_test"), false);
  });

  it("wraps async cron jobs and pings heartbeat with /fail & /start path suffixes and plain-text body", async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url, method: init.method, headers: init.headers, body: init.body });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const watch = new ImpulseWatch({ apiKey: "test-key", fetch: mockFetch });

    const out = await watch.wrapCron("hb_live_token123", async () => "done");
    assert.equal(out, "done");
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /^https:\/\/hb\.impulsewatch\.io\/ping\/hb_live_token123\?duration_ms=\d+$/);

    await assert.rejects(
      () => watch.wrapCron("hb_live_token123", async () => { throw new Error("boom"); }),
      /boom/,
    );
    assert.equal(calls.length, 1, "must not send false-positive OK ping when job fails");

    await assert.rejects(
      () => watch.wrapCron("hb_live_token123", async () => { throw new Error("disk full"); }, { reportFailure: true }),
      /disk full/,
    );
    assert.equal(calls.length, 2);
    assert.match(calls[1].url, /^https:\/\/hb\.impulsewatch\.io\/ping\/hb_live_token123\/fail\?duration_ms=\d+$/);
    assert.equal(calls[1].headers["Content-Type"], "text/plain; charset=utf-8");
    assert.equal(calls[1].body, "disk full");
    assert.ok(!calls[1].url.includes("status=") && !calls[1].url.includes("msg="));

    await watch.pingHeartbeat("hb_live_token123", { status: "start" });
    assert.equal(calls[2].url, "https://hb.impulsewatch.io/ping/hb_live_token123/start");
  });

  it("calls authenticated API endpoints and surfaces ImpulseWatchError on non-2xx", async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url, method: init.method, auth: init.headers.Authorization, body: init.body });
      if (url.includes("/v1/monitors/bad")) {
        return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
      }
      return new Response(JSON.stringify({ monitors: [] }), { status: 200 });
    };
    const watch = new ImpulseWatch({ apiKey: "iw_test_token", fetch: mockFetch });
    const res = await watch.listMonitors();
    assert.deepEqual(res, { monitors: [] });
    assert.equal(calls[0].auth, "Bearer iw_test_token");

    await assert.rejects(
      () => watch.getMonitor("bad"),
      (err) => err instanceof ImpulseWatchError && err.status === 404,
    );
  });

  it("generates safe RUM/Widget tags and healthz middleware responses", async () => {
    assert.match(rumScriptTag("site_1", "org-123"), /cdn\.impulsewatch\.io\/rum\/beacon\.min\.js/);
    assert.match(statusWidgetTag("https://acme.status.impulsewatch.io"), /cdn\.impulsewatch\.io\/widget\.min\.js/);
    assert.match(
      statusWidgetTag("https://acme.status.impulsewatch.io", { mode: "banner-only", banner: "off", locale: "ja" }),
      /data-mode="banner-only" data-banner="off" data-theme="auto" data-locale="ja"/,
    );
    assert.throws(() => statusWidgetTag("http://insecure.example.com"), TypeError);

    let body = "";
    let status = 0;
    const headers = {};
    const mw = healthzMiddleware({ db: async () => true, cache: async () => false });
    await mw({}, {
      set statusCode(v) { status = v; },
      setHeader(k, v) { headers[k] = v; },
      end(b) { body = b; },
    });
    assert.equal(status, 503);
    assert.equal(JSON.parse(body).status, "degraded");
  });

  it("exposes AI Intelligence methods (status, anomalies, briefs, analyze, deploy, auditSetup)", async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : null });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const watch = new ImpulseWatch({ apiKey: "iw_ai_key", fetch: mockFetch });

    await watch.getIntelligenceStatus();
    await watch.listAnomalies({ status: "open", kind: "latency_spike", limit: 10 });
    await watch.listBriefs({ incidentId: "inc_1", limit: 5 });
    await watch.analyze({ incident_id: "inc_1" });
    await watch.recordDeploy({ service_name: "api", commit_sha: "abc1234" });
    await watch.auditSetup({ configs: [{ name: "nginx.conf", content: "server {}" }] });

    assert.equal(calls.length, 6);
    assert.equal(calls[0].url, "https://api.impulsewatch.io/v1/intelligence/status");
    assert.equal(calls[1].url, "https://api.impulsewatch.io/v1/anomalies?status=open&limit=10&kind=latency_spike");
    assert.equal(calls[2].url, "https://api.impulsewatch.io/v1/intelligence/briefs?limit=5&incident_id=inc_1");
    assert.equal(calls[3].method, "POST");
    assert.equal(calls[3].url, "https://api.impulsewatch.io/v1/intelligence/analyze");
    assert.equal(calls[3].body.trigger_source, "sdk_node");
    assert.equal(calls[4].url, "https://api.impulsewatch.io/v1/deploys");
    assert.equal(calls[4].body.commit_sha, "abc1234");
    assert.equal(calls[5].url, "https://api.impulsewatch.io/v1/intelligence/audit-setup");
    assert.equal(calls[5].body.trigger_source, "sdk_node");
  });

  it("sends name on createMaintenanceWindow and calls singular /v1/audit-log", async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : null });
      return new Response(JSON.stringify({ id: "mw_1", name: "DB Upgrade" }), { status: 201 });
    };
    const watch = new ImpulseWatch({ apiKey: "iw_contract_key", fetch: mockFetch });

    await watch.createMaintenanceWindow({
      name: "DB Upgrade",
      startsAt: "2026-12-20T06:00:00Z",
      endsAt: "2026-12-20T06:30:00Z",
      monitorIds: ["m1"],
    });
    await watch.createMaintenanceWindow({
      title: "Legacy Deploy",
      startsAt: "2026-12-20T07:00:00Z",
      endsAt: "2026-12-20T07:15:00Z",
    });
    await watch.listAuditLogs({ limit: 20, category: "changes", q: "monitor" });
    await watch.listAuditLogs({ limit: 15, action: "monitor.updated" });

    assert.equal(calls[0].body.name, "DB Upgrade");
    assert.equal("title" in calls[0].body, false);
    assert.equal(calls[1].body.name, "Legacy Deploy");
    assert.equal(calls[2].url, "https://api.impulsewatch.io/v1/audit-log?limit=20&category=changes&q=monitor");
    assert.equal(calls[3].url, "https://api.impulsewatch.io/v1/audit-log?limit=15&q=monitor.updated");
  });

  it("supports Database Monitoring, Server Agents quota, and Pulse caching", async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : null });
      return new Response(JSON.stringify({ ok: true, databases: [], agents: [] }), { status: 200 });
    };
    const watch = new ImpulseWatch({ apiKey: "iw_db_key", fetch: mockFetch });

    await watch.listDatabases();
    await watch.getDatabase("db_1", { range: "7d" });
    await watch.testDatabaseConnection({ engine: "postgres", dsn: "postgres://ro:pw@db.example.com:5432/app?sslmode=require" });
    await watch.createDatabase({ name: "Prod PG", engine: "postgres", alert_preset: "intermediate" });
    await watch.updateDatabase("db_1", { alert_preset: "full" });
    await watch.pollDatabase("db_1");
    await watch.runDatabaseCommand("db_1", { command: "\\di", read_only: true });
    await watch.deleteDatabase("db_1");
    await watch.askPulse({ message: "Diagnose db_1", cache_key: "db_diag:db_1:abc", ephemeral: true });
    await watch.listAgents();

    assert.equal(calls.length, 10);
    assert.equal(calls[0].url, "https://api.impulsewatch.io/v1/databases");
    assert.equal(calls[1].url, "https://api.impulsewatch.io/v1/databases/db_1?range=7d");
    assert.equal(calls[2].url, "https://api.impulsewatch.io/v1/databases/test");
    assert.equal(calls[3].body.alert_preset, "intermediate");
    assert.equal(calls[4].method, "PATCH");
    assert.equal(calls[5].url, "https://api.impulsewatch.io/v1/databases/db_1/poll");
    assert.equal(calls[6].url, "https://api.impulsewatch.io/v1/databases/db_1/psql");
    assert.equal(calls[7].method, "DELETE");
    assert.equal(calls[8].url, "https://api.impulsewatch.io/v1/intelligence/copilot");
    assert.equal(calls[8].body.ephemeral, true);
    assert.equal(calls[9].url, "https://api.impulsewatch.io/v1/agents");
  });
});
