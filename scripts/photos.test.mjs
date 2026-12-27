import "./ts.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, realpath, rm, rename } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const { album } = await import("../server/photos.ts");
const { gallery } = await import("../server/gallery.ts");

test("album: numeric order, immediate visible image files only", async t => {
 const dir = await realpath(await mkdtemp(join(tmpdir(),"lobi-album-")));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 await mkdir(join(dir,"folder.png"));
 for (const file of ["10.jpg","2.PNG","1.webp",".hide.jpg","test.js","note.txt"]) await writeFile(join(dir,file),file);
 const session = {id:"test"};
 const a = await album(session,join(dir,"2.PNG"));
 assert.deepEqual(a.names, ["1.webp","2.PNG","10.jpg"]);
 assert.equal(a.index,1);
 assert.equal(session.assets.size,3);
 const load=session.assets.get(a.prefix+1);
 assert.equal((await load()).type,"image/png");
 assert.equal((await load()).data.toString(),"2.PNG");
 await assert.rejects(album(session,join(dir,".hide.jpg")));
 await rename(join(dir,"2.PNG"),join(dir,"old.png"));
 await mkdir(join(dir,"2.PNG"));
 await assert.rejects(load());
});
test("photo names cannot break out of the gallery script",()=>{
 const html=gallery({names:["</script><script>alert(1)</script>.jpg"],index:0,prefix:"abc"});
 assert.equal(html.split("</script>").length,2);
 new Function(html.split("<script>")[1].split("</script>")[0]);
});
