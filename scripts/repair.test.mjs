import "./ts.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {mkdtemp,writeFile,mkdir,rm,symlink} from "node:fs/promises";
const {repairMissingLink}=await import("../server/repair.ts");
const {chatPreview}=await import("../client/chat-photo.ts");

test("a file sheet with an invisible prefix is recoverable regardless of the message renderer",async t=>{
 const root=await mkdtemp(join(tmpdir(),"lobi-link-"));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const folder=join(root,"_workspace","local-view","flow030");
 await mkdir(folder,{recursive:true});
 const chat={id:"a",panelId:"paseo/agent",params:{agentId:"a"}};
 const prev={explorer:{visible:false},focusedTabId:"a",tabs:[chat],panes:[{id:1,activeTabId:"a"}],focusedPaneId:1};
 for(const file of ["Lobi.mp4","index.html","read me.txt","Walk.csv","a.pdf","photos.zip","book.xlsx"]){
  const target=join(folder,file);
  await writeFile(target,"ok");
  for(const mark of ["\u200b","\ufeff","\u2060","%E2%80%8B","%e2%81%a0","%EF%BB%BF"]){
   const rel=join("_workspace","local-view","flow030",file);
   for(const path of [mark+rel,join(root,mark+rel),rel+mark]){
    const sheet={id:"b",panelId:"paseo/file",params:{path},paneId:null};
    const next={...prev,tabs:[chat,sheet],focusedTabId:"b"};
    assert.equal(chatPreview(prev,next,"a")?.kind,"repair");
    assert.equal(await repairMissingLink(path,root),target);
   }
  }
 }
});
test("do not guess a file or redirect an existing path, traversal or link outside the workspace",async t=>{
 const dir=await mkdtemp(join(tmpdir(),"lobi-link-"));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const root=join(dir,"root"),outside=join(dir,"outside");
 await mkdir(root);await mkdir(outside);
 for(const p of ["real.txt","\u200breal.txt","other.txt","app.exe"])await writeFile(join(root,p),"ok");
 await writeFile(join(outside,"x.txt"),"private");
 await symlink(outside,join(root,"escape"),process.platform==="win32"?"junction":"dir");
 for(const path of ["\u200breal.txt","real.txt","ot\u200bher.txt","\u200bapp.exe","\u200bmissing.txt","\u200b../outside/x.txt","\u200bescape/x.txt","\u200b//host/other.txt","//host/\u200bother.txt","\u200bhttps://site/x.txt",join(outside,"\u200bx.txt")])
  assert.equal(await repairMissingLink(path,root),null,path);
 assert.equal(await repairMissingLink("\u200bother.txt",null),null);
});
