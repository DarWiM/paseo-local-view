import test from "node:test";
import assert from "node:assert/strict";
import { serveOnce } from "../server/browser.ts";

test("preview stays local, ignores link scanners and serves only once", async t => {
	const job = new AbortController();
	t.after(() => job.abort());
	const { server, key, origin } = await serveOnce("sample copy", job.signal);
	assert.equal(server.address().address, "127.0.0.1");
	const take = token => fetch(origin + "/take", {method:"POST", headers:{"X-Lobi":token}});
	const landing = await (await fetch(origin)).text();
	assert.ok(!landing.includes(key) && !landing.includes("sample copy"));
	assert.equal((await fetch(origin + "/take")).status, 404);
	assert.equal((await take("wrong")).status, 404);
	const replies = await Promise.all([take(key), take(key)]);
	assert.deepEqual(replies.map(r => r.status).sort(), [200,404]);
	const ok = replies.find(r => r.ok);
	assert.equal(ok.headers.get("cache-control"), "no-store");
	assert.equal(await ok.text(), "sample copy");
});
for (const reason of ["expiry","shutdown"]) test(reason + " stops listener", async () => {
	const job = new AbortController();
	const {server} = await serveOnce("copy", job.signal, 40);
	const closed = new Promise(resolve => server.once("close",resolve));
	if (reason === "shutdown") job.abort();
	await closed;
	assert.equal(server.listening,false);
});

test("waits for the tunnel to register and stops the helper on unload", async t => {
	const cp = (await import("node:child_process")).default;
	const { syncBuiltinESMExports } = await import("node:module");
	const { EventEmitter } = await import("node:events");
	const { PassThrough } = await import("node:stream");
	const { browserLink } = await import("../server/browser.ts");
	const job = new AbortController();
	const previous = process.env.LOBI_CLOUDFLARED;
	process.env.LOBI_CLOUDFLARED = process.execPath;
	const helper = new EventEmitter();
	helper.stderr = new PassThrough();
	let killed = false, origin;
	const fetchLocal = globalThis.fetch;
	t.mock.method(globalThis, "fetch", async (url, options) => {
		assert.equal(url, "https://example-test.trycloudflare.com");
		return fetchLocal(origin, options);
	});
	helper.kill = () => { killed = true; };
	t.after(() => {
		job.abort();
		t.mock.restoreAll();
		syncBuiltinESMExports();
		if (previous === undefined) delete process.env.LOBI_CLOUDFLARED;
		else process.env.LOBI_CLOUDFLARED = previous;
	});
	t.mock.method(cp, "spawn", (_, args) => {
		origin = args.at(-1);
		assert.match(args.at(-1), /^http:\/\/127\.0\.0\.1:\d+$/);
		setImmediate(() => {
			helper.stderr.write("https://example-test.trycloudflare.com ");
			helper.stderr.write("Registered tunnel connection");
		});
		return helper;
	});
	syncBuiltinESMExports();
	const link = await browserLink("test",job);
	assert.match(link,/^https:\/\/example-test\.trycloudflare\.com\/#\w{64}$/);
	job.abort();
	await new Promise(r => setImmediate(r));
	assert.ok(killed);
});

test("a warm tunnel rotates the key and never serves a previous copy", async t => {
	const job = new AbortController();
	t.after(() => job.abort());
	const { key, renew, origin } = await serveOnce("A", job.signal);
	const take = token => fetch(origin + "/take", { method: "POST", headers: {"X-Lobi":token} });
	const b = renew("B");
	assert.notEqual(key, b);
	assert.equal((await take(key)).status, 404);
	assert.equal(await (await take(b)).text(), "B");
	const c = renew("C");
	assert.equal((await take(b)).status, 404);
	assert.equal(await (await take(c)).text(), "C");
	assert.equal((await take(c)).status, 404);
	job.abort();
	assert.throws(() => renew("D"));
});
