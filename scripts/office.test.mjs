import "./ts.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {zipSync} from "fflate";
import {mkdtemp,writeFile,realpath,rm,appendFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Script} from "node:vm";
const {officePage}=await import("../server/office.ts");

async function sample(t,ext,parts){
	const dir=await mkdtemp(join(tmpdir(),"lobi-"));
	t.after(()=>rm(dir,{recursive:true,force:true}));
	const file=join(dir,"sample."+ext);
	await writeFile(file,zipSync(Object.fromEntries(Object.entries({"[Content_Types].xml":"<Types/>",...parts}).map(([k,v])=>[k,Buffer.from(v)]))));
	return realpath(file);
}

for(const [ext,main] of Object.entries({docx:"word/document.xml",pptx:"ppt/presentation.xml",xlsx:"xl/workbook.xml"})){
	test("Office shell "+ext, async t=>{
		const path=await sample(t,ext,{[main]:"<doc/>"});
		const session={id:"test"};
		const html=await officePage(session,path);
		assert.equal(session.office,true);
		new Script(html.slice(html.indexOf("<script>")+8,html.lastIndexOf("</script>")));
	});
}
test("Loads images on request and rejects stale entries", async t=>{
	const path=await sample(t,"docx",{"word/document.xml":"<doc/>","word/media/image.png":"image bytes"});
	const session={id:"test"};
	await officePage(session,path);
	const [fetch]=session.assets.values();
	assert.equal((await fetch()).data.toString(),"image bytes");
	await appendFile(path,"changed");
	await assert.rejects(fetch(),/changed/);
});
test("Rejects mismatched, active and oversized Office parts",async t=>{
	for(const parts of [{"word/document.xml":"<doc/>"},{"xl/workbook.xml":"<!DOCTYPE doc>"},{"xl/workbook.xml":"<doc/>","xl/vbaProject.bin":"macro"},{"xl/workbook.xml":"<doc/>","xl/worksheets/sheet1.xml":'<dimension ref="A1:XFD1048576"/>'}]){
		await assert.rejects(officePage({id:"test"},await sample(t,"xlsx",parts)),/Cannot preview|preview limit/);
	}
});
