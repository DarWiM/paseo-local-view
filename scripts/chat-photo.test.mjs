import "./ts.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
const { chatPreview } = await import("../client/chat-photo.ts");

const chat = {id:"chat",panelId:"paseo/agent",params:{agentId:"a"},paneId:"main"};
const prev = {tabs:[chat],panes:[{id:"main",activeTabId:"chat"}],focusedPaneId:"main",focusedTabId:"chat",explorer:{visible:false}};
const file = {id:"new",panelId:"paseo/file",paneId:null,modified:false,params:{path:"pics/A.JPG"}};
const opened = (changes={}) => ({...prev,focusedTabId:"new",tabs:[chat,{...file,...changes}]});

test("fresh mobile image sheet over the matching chat",()=>{
	for(const path of ["pics/A.JPG","F:/작업/해안.png","/tmp/photo.heic"])
		assert.deepEqual(chatPreview(prev,opened({params:{path}}),"a"),{id:"new",path,kind:"photo"});
});
test("leave existing tabs, Explorer, other chats and modified sheets alone",()=>{
	const next = opened();
	for(const before of [{...prev,tabs:next.tabs},{...prev,explorer:{visible:true}},next])
		assert.equal(chatPreview(before,next,"a"),undefined);
	assert.equal(chatPreview(prev,next,"b"),undefined);
	assert.equal(chatPreview(prev,{...next,explorer:{visible:true}},"a"),undefined);
	for(const change of [{paneId:"main"},{panelId:"another/file"},{modified:true}])
		assert.equal(chatPreview(prev,opened(change),"a"),undefined);
});
test("leave line jumps, remote URLs and other documents alone",()=>{
	for(const params of [{path:"x.png",lineStart:1},{path:"report.pdf"},{path:"https://example.org/i.png"},{path:"//host/i.png"},{}])
		assert.equal(chatPreview(prev,opened({params}),"a"),undefined);
});

test("local chat HTML opens the Lobi page, including the CONPLUS link",()=>{
	for(const path of ["F:/workspace/sample-app/dist/preview.html","dist/test.HTM","/tmp/demo.xhtml"]){
		const next=opened({params:{path}});
		assert.deepEqual(chatPreview(prev,next,"a"),{id:"new",path,kind:"html"});
		assert.equal(chatPreview(prev,next,"other"),undefined);
		assert.equal(chatPreview({...prev,explorer:{visible:true}},next,"a"),undefined);
	}
	for(const params of [{path:"test.html",lineStart:13},{path:"https://example.org/test.html"},{path:"//host/test.html"}])
		assert.equal(chatPreview(prev,opened({params}),"a"),undefined);
});
