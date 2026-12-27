import "./ts.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const {inspectDocument}=await import("../server/documents.ts");
const {documentGroup,textExtensions}=await import("../shared/documents.ts");

test("document info returns only the requested file metadata",async t=>{
 const root=await mkdtemp(join(tmpdir(),"lobi-docs-"));
 t.after(()=>rm(root,{recursive:true,force:true}));
 for(const n of ["1.pdf","2.xlsx","10.DOCX","3.zip","4.md","5.html","6.png",".3.pdf","~$2.xlsx"])await writeFile(join(root,n),"test");
 await mkdir(join(root,"7.pdf"));
 const info=await inspectDocument("2.xlsx",root);
 assert.deepEqual(info,{name:"2.xlsx",path:join(root,"2.xlsx"),size:4,modified:info.modified});
 assert.ok(Number.isFinite(info.modified));
 await assert.rejects(inspectDocument("7.pdf",root));
});
test("only local documents have a file info action",async()=>{
 for(const path of ["https://remote/1.pdf","//remote/test.xlsx","file://remote/test.html","app.exe","x.png"])await assert.rejects(inspectDocument(path,null));
 for(const ext of textExtensions)assert.equal(documentGroup("n."+ext),"text");
 assert.equal(documentGroup("README"),null);
 assert.equal(documentGroup("movie.mp4"),null);
});

const {closePage}=await import("../client/close-page.ts");
test("dismiss only returns to an existing chat in the same pane, once",()=>{
 const page={id:"doc",paneId:"here",panelId:"local-view/page"};
 const chat={id:"origin",paneId:"here",panelId:"paseo/agent",params:{agentId:"a"}};
 function simulate(current,other,focusedTabId="doc"){
  const calls=[];
  const layout={get:()=>({focusedTabId,tabs:[current,other]}),
   focus(id){calls.push("focus "+id);focusedTabId=id},
   close(id){calls.push("close "+id);focusedTabId=null}};
  closePage(layout,"doc","a");
  closePage(layout,"doc","a");
  return calls;
 }
 assert.deepEqual(simulate(page,chat),["focus origin","close doc"]);
 assert.deepEqual(simulate(page,{...chat,paneId:"other"}),["close doc"]);
 assert.deepEqual(simulate(page,{...chat,params:{agentId:"b"}}),["close doc"]);
 assert.deepEqual(simulate({...page,paneId:null},chat),["close doc"]);
 assert.deepEqual(simulate(page,chat,"origin"),[]);
 assert.deepEqual(simulate({...page,modified:true},chat),[]);
});
