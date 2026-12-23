import "./ts.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import vm from "node:vm";
const { buildPage, place } = await import("../server/page.ts");
const { bridge } = await import("../server/bridge.ts");
const { fileUrl, readUrl, resolvePath } = await import("../server/source.ts");

const top = realpathSync(mkdtempSync(join(tmpdir(), "local view ")));
const site = join(top, "가게 시안");
const session = (more = {}) => ({ id: "s", roots: [site], home: site, cookies: new Map(), blocked: new Set([6767]), used: 0, ...more });
let server, other, port, otherPort, seen;
before(async () => {
	mkdirSync(join(site, "css"), { recursive: true }); mkdirSync(join(site, ".git"));
	writeFileSync(join(site, "첫 화면.html"), `<!doctype html><html><head><title>가게 &amp; 카페</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'"><link rel="stylesheet" href="css/a.css"><script src="a.js" defer></script></head><body><img src="p.png"><script>var x="<style>";window.location.href</script></body></html>`);
	writeFileSync(join(site, "css", "a.css"), `@import "b.css"; body{background:url(../p.png)}`);
	writeFileSync(join(site, "css", "b.css"), `h1{color:red}`);
	writeFileSync(join(site, "a.js"), `document.title="</script>"`);
	writeFileSync(join(site, "p.png"), Buffer.from([1, 2, 3]));
	for (const name of [".env", "key.pem", ".git/config.json"]) writeFileSync(join(site, name), "secret");
	writeFileSync(join(top, "outside.json"), "{}");
	server = createServer((req, res) => {
		seen = req.headers;
		if (req.url === "/move") return res.writeHead(302, { location: "/home", "set-cookie": "sid=7; Path=/; HttpOnly" }).end();
		if (req.url === "/away") return res.writeHead(302, { location: "http://example.com/" }).end();
		res.writeHead(200, { "content-type": "text/html" }).end("<h1>ok</h1>");
	});
	other = createServer((req, res) => res.writeHead(200, req.url === "/open" ? { "access-control-allow-origin": "*" } : {}).end("other"));
	await Promise.all([server, other].map(s => new Promise(done => s.listen(0, "127.0.0.1", done))));
	port = server.address().port; otherPort = other.address().port;
});
after(() => { server.close(); other.close(); rmSync(top, { recursive: true }); });

test("a file page comes out as one document", async () => {
	const s = session(), answer = await readUrl(s, fileUrl(join(site, "첫 화면.html")), null);
	const page = await buildPage(s, answer);
	assert.equal(page.title, "가게 & 카페");
	assert.match(page.html, /h1\{color:red\}/);
	assert.match(page.html, /background:url\("data:image\/png;base64,AQID"\)/);
	assert.match(page.html, /__localView\.later\(/);
	assert.match(page.html, /var x="<style>";window\.__localViewLocation\.href/);
	assert.doesNotMatch(page.html, /<meta[^>]*security-policy/i);
	assert.doesNotMatch(page.html, /<link/);
});
test("the script put into the page parses", () => {
	new vm.Script(bridge("http://localhost:1/", "var BASE='http://localhost:1/',MAPS=[];"));
	assert.equal(place("window.location.href; mywindow.location"), "window.__localViewLocation.href; mywindow.location");
});
test("plain location is checked while the code runs", () => {
	assert.equal(place("a()\nlocation.href = b; x.location.href; route.location"), "a()\n__localView.at(location).href = b; x.location.href; route.location");
	assert.equal(place("import('./a.js')"), "__localView.load('./a.js')");
});
test("a file page reads web files of its folder only", async () => {
	const s = session(), from = fileUrl(join(site, "첫 화면.html")), code = async path => (await readUrl(s, fileUrl(path), from)).status;
	assert.equal(await code(join(site, "p.png")), 200);
	for (const name of [".env", "key.pem", join(".git", "config.json"), join("..", "outside.json")]) assert.equal(await code(join(site, name)), 403, name);
	assert.equal((await readUrl(s, "http://local.file/css/b.css", from)).status, 200);
	assert.equal((await readUrl(s, "http://local.file/none.css", from)).status, 404);
	await assert.rejects(readUrl(s, fileUrl(join(site, "p.png")), `http://localhost:${port}/`), /cannot read files/);
});
test("a local server gets its cookie back, and a redirect must stay here", async () => {
	const s = session(), at = `http://localhost:${port}`;
	const got = await readUrl(s, at + "/move", null);
	assert.equal(got.url, at + "/home");
	await readUrl(s, at + "/home", at + "/home");
	assert.equal(seen.cookie, "sid=7");
	await assert.rejects(readUrl(s, at + "/away", null), /this computer/);
	await assert.rejects(readUrl(s, "http://127.0.0.1:6767/", null), /6767/);
});
test("another port answers only when it allows the page", async () => {
	const s = session(), from = `http://localhost:${port}/`;
	assert.equal((await readUrl(s, `http://localhost:${otherPort}/open`, from)).body.toString(), "other");
	await assert.rejects(readUrl(s, `http://localhost:${otherPort}/shut`, from));
});
test("Git Bash paths open on Windows", { skip: process.platform !== "win32" }, () => {
	assert.equal(resolvePath("/f/a b/c.html", null), "F:\\a b\\c.html");
	assert.equal(resolvePath("x/c.html", "F:\\w"), "F:\\w\\x\\c.html");
});
