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

  it("wraps async cron jobs and pings heartbeat only on success by default", async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url, method: init.method });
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
      statusWidgetTag("https://acme.status.impulsewatch.io", { locale: "ja" }),
      /data-locale="ja"/,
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
});
