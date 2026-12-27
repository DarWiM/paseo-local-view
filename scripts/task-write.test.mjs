import "./ts.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
const {writeTask}=await import("../client/task-write.ts");

test("changes just one Markdown marker, including quoted and numbered lists",async()=>{
	const original="🌅\r\n- [ ] 체크\r\n> 1. [X] 체크\r\n";
	let disk=original;
	const file={extension:"md",readText:async()=>disk,writeText:async text=>{disk=text;}};
	await writeTask(file,disk,original.lastIndexOf("X"),false);
	assert.equal(disk,original.replace("[X]","[ ]"));
	await writeTask(file,disk,original.indexOf("[")+1,true);
	assert.equal(disk,original.replace("[X]","[ ]").replace("[ ]","[x]"));
});
test("does not overwrite a changed document or force a write after a conflict",async()=>{
	const text="- [ ] A";
	let writes=0;
	const file={extension:"markdown",readText:async()=>text+"!",writeText:async(...args)=>{writes++;assert.equal(args.length,1);throw Error("conflict");}};
	await assert.rejects(writeTask(file,text,3,true),/changed/);
	file.readText=async()=>text;
	for(const pos of [-1,0,2,4,10])await assert.rejects(writeTask(file,text,pos,true),/invalid/);
	await assert.rejects(writeTask({...file,extension:"ts"},text,3,true),/invalid/);
	assert.equal(writes,0);
	await assert.rejects(writeTask(file,text,3,true),/conflict/);
	assert.equal(writes,1);
});
