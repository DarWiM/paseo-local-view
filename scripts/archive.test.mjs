import "./ts.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,rm,readdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {zipSync} from "fflate";
const {readArchive,archiveAlbum}=await import("../server/archive.ts");
async function sample(t,entries) {
	const dir=await mkdtemp(join(tmpdir(),"lobi-zip-"));
	t.after(()=>rm(dir,{recursive:true,force:true}));
	const path=join(dir,"test.zip");
	await writeFile(path,zipSync(entries));
	return {dir,path};
}
test("read a selected UTF-8 member without extracting any files",async t=>{
	const {dir,path}=await sample(t,{"폴더/test.csv":Buffer.from("이름,거리"),"draft.md":Buffer.from("- [ ] original"),"empty/":new Uint8Array()});
	const {items,version}=await readArchive({path});
	assert.deepEqual(items.map(v=>v.kind),["text","text","folder"]);
	assert.equal((await readArchive({path,member:items[0].name,version})).content,"이름,거리");
	assert.deepEqual(await readdir(dir),["test.zip"]);
	await writeFile(path,zipSync({"new.txt":Buffer.from("new")}));
	await assert.rejects(readArchive({path,member:items[0].name,version}),/changed/);
});
test("ZIP lists but never opens oversized and unsupported members",async t=>{
	const {path}=await sample(t,{"large.txt":new Uint8Array(2097153),"run.exe":new Uint8Array()});
	const {version,items}=await readArchive({path});
	assert.deepEqual(items.map(v=>v.kind),["large","other"]);
	for(const member of ["large.txt","run.exe","../bad","missing.csv"])await assert.rejects(readArchive({path,member,version}));
});
test("rejects unsafe ZIP paths and damaged data",async t=>{
	const {path}=await sample(t,{"../escape.txt":Buffer.from("no")});
	await assert.rejects(readArchive({path}));
	const zip=Buffer.from(zipSync({"file.txt":Buffer.from("original")},{level:0}));
	zip[zip.indexOf("original")]^=1;
	await writeFile(path,zip);
	const {version}=await readArchive({path});
	await assert.rejects(readArchive({path,version,member:"file.txt"}),/checksum/);
	await writeFile(path,"invalid");
	await assert.rejects(readArchive({path}));
});

test("archive album isolates the folder and lazily checks the version",async t=>{
	const image=Buffer.alloc(950000,42);
	const {path}=await sample(t,{"a/10.jpg":image,"a/2.jpg":image,"a/nested/3.jpg":image,"b/1.jpg":image,"a/note.txt":Buffer.from("ok")});
	const {version}=await readArchive({path});
	const session={id:"check"};
	const {names,index,prefix}=await archiveAlbum(session,path,version,"a/10.jpg");
	assert.deepEqual(names,["2.jpg","10.jpg"]);
	assert.equal(index,1);
	assert.equal(session.assets.size,2);
	assert.deepEqual((await session.assets.get(prefix+1)()).data,image);
	await assert.rejects(archiveAlbum(session,path,version,"a/note.txt"));
	await writeFile(path,"changed");
	await assert.rejects(session.assets.get(prefix+0)(),/changed/);
});
test("large text entries stay readable above the previous threshold",async t=>{
	const csv="id,course\n"+"1,coast\n".repeat(130000);
	const {path}=await sample(t,{"data.csv":Buffer.from(csv)});
	const {version}=await readArchive({path});
	assert.equal((await readArchive({path,version,member:"data.csv"})).content,csv);
});
