import "./ts.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
const { gallery } = await import("../server/gallery.ts");
const { readerHtml } = await import("../client/reader-html.ts");

function galleryLabels(locale) {
	const html = gallery({ names: ["a.jpg"], index: 0, prefix: "album" }, locale);
	const code = html.match(/const ui=([^\n]+);/)?.[1];
	assert.ok(code, "gallery needs per-request labels");
	return vm.runInNewContext(`(${code})`, {navigator:{language:"ko-KR"}});
}
test("Paseo language overrides the browser per request; legacy clients use browser language", () => {
	assert.equal(galleryLabels("en").close, "Close");
	assert.equal(galleryLabels("ko-KR").close, "닫기");
	assert.equal(galleryLabels("fr").close, "Close");
	assert.equal(galleryLabels().close, "닫기");
});
test("reader search follows the client locale", () => {
	const html = readerHtml({text:"sample",ext:"txt",locale:"ko-KR",colors:{}});
	assert.ok(html.includes('aria-label="찾기"'));
});
