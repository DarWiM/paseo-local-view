import "./ts.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";
const { album } = await import("../server/photos.ts");
const { inspectMovie, moviePart, readOriginal, closeMovie } = await import("../server/movie.ts");
const { player } = await import("../server/player.ts");
const { AUDIO, IMAGE } = await import("../shared/links.ts");

function folder(t) {
	const path = realpathSync(mkdtempSync(join(tmpdir(), "Lobi media ")));
	t.after(() => rmSync(path, {recursive:true,force:true,maxRetries:5}));
	return path;
}
test("recognize local media by exact extension", () => {
	for (const ext of ["HEIF","heic","TIF","tiff"]) assert.ok(IMAGE.test("sample."+ext));
	for (const ext of ["MP3","m4a","wav","FLAC"]) assert.ok(AUDIO.test("sample."+ext));
	assert.ok(!AUDIO.test("note.mp3.html") && !IMAGE.test("file.heic.txt"));
});
test("audio uses native controls, opt-in playback and escaped title", () => {
	const html=player(5,true,123,true,{name:"</strong><script>oops</script>.mp3",mime:"audio/mpeg"});
	assert.equal(html.split("<script>").length,2);
	assert.match(html,/<audio controls preload/);
	assert.doesNotMatch(html,/<video|<audio[^>]*autoplay/);
	new Script(html.split("<script>")[1].split("</script>")[0]);
});
const tools=["ffmpeg","ffprobe"].every(cmd=>spawnSync(cmd,["-version"]).status===0);
for (const ext of ["mp3","m4a","wav","flac"]) test("native fallback, AAC stream and seek: "+ext,{skip:!tools},async t=>{
	const file=join(folder(t),"오디오 test."+ext);
	execFileSync("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","anullsrc=r=44100:cl=stereo","-t","5",file]);
	const info=await inspectMovie(file);
	t.after(()=>closeMovie(info));
	assert.ok(info.audioType.startsWith("audio/") && info.original);
	const first=await readOriginal(info,0);
	assert.deepEqual(Buffer.from(first.text,"base64"),readFileSync(file).subarray(0,600000));
	for(const start of [0,2]){
		const chunks=[];
		for(let i=0;i<50;i++){
			const part=await moviePart(info,"audio-"+start,i,start);
			chunks.push(Buffer.from(part.text,"base64"));
			if(part.eof)break;
		}
		const input=Buffer.concat(chunks);
		assert.ok(input.includes("moof"));
		const codec=execFileSync("ffprobe",["-v","error","-show_entries","stream=codec_name","-of","csv=p=0","pipe:0"],{input});
		assert.equal(codec.toString().trim(),"aac");
	}
});
const py=process.platform==="win32"?"python":"python3";
const pillow=spawnSync(py,["-E","-P","-c","import PIL,pillow_heif"]).status===0;
test("HEIC and TIFF previews share an album and preserve originals",{skip:!pillow},async t=>{
	const root=folder(t);
	execFileSync(py,["-E","-P","-c",`from PIL import Image
import pillow_heif
pillow_heif.register_heif_opener()
im=Image.new("RGB",(128,72),"navy")
im.save("1.HEIC", "HEIF")
im.save("2.tif","TIFF")`],{cwd:root});
	const session={id:"files"};
	const a=await album(session,join(root,"1.HEIC"));
	assert.deepEqual(a.names,["1.HEIC","2.tif"]);
	for(const [i,name] of a.names.entries()){
		const before=readFileSync(join(root,name));
		const {data,type}=await session.assets.get(a.prefix+i)();
		assert.equal(type,"image/jpeg");
		assert.equal(data.readUInt16BE(0),0xffd8);
		assert.deepEqual(readFileSync(join(root,name)),before);
	}
});
