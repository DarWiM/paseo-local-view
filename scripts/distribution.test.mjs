import test from "node:test";
import assert from "node:assert/strict";
import {isBuiltin} from "node:module";
import {build} from "esbuild";
import {readFileSync, existsSync} from "node:fs";
import {readdir} from "node:fs/promises";

test("Paseo server loads without an npm install, including type dependencies",async()=>{
 const bundle=await build({entryPoints:["index.server.ts"],platform:"node",bundle:true,write:false,packages:"external",metafile:true});
 for(const out of Object.values(bundle.metafile.outputs))for(const {path} of out.imports)
  assert.ok(isBuiltin(path)||/^(@getpaseo\/plugin(\/server)?|zod)$/.test(path),path);
 for(const dir of ["server","shared"])for(const file of await readdir(dir)){
  if(!/\.(ts|cts)$/.test(file))continue;
  const src=readFileSync(dir+"/"+file,"utf8");
  assert.doesNotMatch(src,/(?:from\s+|import\()["'](?:yauzl|fflate)["']/);
 }
});
test("release gallery and notices ship with the source",()=>{
 const meta=JSON.parse(readFileSync("paseo-plugin.json"));
 const pkg=JSON.parse(readFileSync("package.json"));
 assert.ok(meta.media[0].endsWith("@v"+pkg.version+"/Lobi.mp4"));
 for(const f of [meta.icon,...meta.media.slice(1),"Lobi.mp4","licenses/zip.txt","licenses/reader.txt","licenses/office.txt"])assert.ok(existsSync(f),f);
});
