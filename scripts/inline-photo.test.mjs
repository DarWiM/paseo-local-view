import "./ts.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
const {photoParts}=await import("../client/inline-photo.ts");

test("separates local photos and preserves surrounding Markdown",()=>{
	const parts=photoParts("Intro\n\n![Dawn](Album/a.png)\n\nCaption\n\n![B](<F:/My Pictures/2.JPG>)");
	assert.deepEqual(parts.map(p=>p.path),[undefined,"Album/a.png",undefined,"F:/My Pictures/2.JPG"]);
	assert.equal(parts[0].markdown,"Intro\n\n");
	assert.equal(parts[2].markdown,"\nCaption\n\n");
});
test("leaves other renderers, URLs, code and file links alone",()=>{
	for(const s of ["![remote](https://site/photo.jpg)","![share](//host/photos/x.png)","[link](x.png)","see ![alt](photo.png)","~~~md\n![](a.png)\n~~~","![](a.png)\n\n~~~ui\ncontent\n~~~"])
		assert.equal(photoParts(s),undefined);
});

const {repairFileLinks}=await import("../client/inline-photo.ts");
test("repair invisible prefixes before file lookup",()=>{
	for(const ext of ["csv","json","zip"]){
		const path="_workspace/local-view/data-check/Walk."+ext;
		for(const mark of ["\u200b","%E2%80%8B","\ufeff","\u2060"])
			assert.equal(repairFileLinks("[test]("+mark+path+")"),"[test]("+path+")");
	}
	assert.equal(repairFileLinks("[a](<\u200ba b.csv>)"),"[a](<a b.csv>)");
});
test("preserve code, remote links and internal filename characters",()=>{
	for(const text of ["[x](a\u200bb.csv)","[x](\u200bhttps://example.com/a.csv)","[x](\u200b//host/a.csv)","~~~md\n[x](\u200ba.csv)\n~~~","\x60[x](\u200ba.csv)\x60"])
		assert.equal(repairFileLinks(text),text);
});
