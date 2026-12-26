import "./ts.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
const { cleanPath, findLinks, loopback } = await import("../shared/links.ts");
const targets = text => findLinks(text).map(x => x.target);

test("a reply's pages and pictures are found once each, in order", () => {
	assert.deepEqual(targets("[시안](dist/demo/index.html) 과 http://localhost:5173/a?b=1. 그리고 `F:/내 폴더/화면 1.png`"),
		["dist/demo/index.html", "http://localhost:5173/a?b=1", "F:/내 폴더/화면 1.png"]);
	assert.deepEqual(targets("[a](a.html) and a.html and ./a.html"), ["a.html"]);
	assert.deepEqual(targets("`C:\\work\\out.html`"), ["C:\\work\\out.html"]);
	assert.deepEqual(targets("Image(\"shots/one.png\")\n"), ["shots/one.png"]);
	assert.deepEqual(targets("[미리보기](<F:/a b/시안.html>)"), ["F:/a b/시안.html"]);
});
test("web sites and other files are left alone", () => {
	assert.deepEqual(targets("https://example.com/a.html [x](https://example.com/b.png) src/app.tsx README.md http://localhost.evil.com/"), []);
});
test("only this computer counts as local", () => {
	for (const url of ["http://localhost:3000", "https://127.0.0.1/", "http://[::1]:8080/x", "http://shop.localhost:1/"]) assert.ok(loopback(url), url);
	for (const url of ["http://localhost.evil.com", "http://192.168.0.2", "ftp://localhost", "nope", "http://localhost@evil.com"]) assert.equal(loopback(url), null, url);
});
test("paths lose their file scheme and escapes", () => {
	assert.equal(cleanPath("file:///F:/a%20b/%EC%8B%9C%EC%95%88.html"), "F:/a b/시안.html");
	assert.equal(cleanPath("/F:/x.html"), "F:/x.html");
	assert.equal(cleanPath("https://x.com/a.html"), null);
	for (const other of ["\\\\pc\\share\\a.html", "//pc/share/a.html", "file://///pc/a.html", "%5C%5Cpc%5Ca.html"]) assert.equal(cleanPath(other), null, other);
});
