import { execFile, spawn, type ChildProcessByStdio } from "node:child_process";
import { open, realpath, stat } from "node:fs/promises";
import type { Readable } from "node:stream";
import { promisify } from "node:util";
import { AUDIO, VIDEO } from "../shared/links";

const run = promisify(execFile);
export type Movie = { audioType?: string; path: string; size: number; modified: number; duration: number; original: boolean; audio: boolean; aac: boolean; copy: boolean; pipe?: Pipe; queue?: Queue; used: number };
let running = 0;

// Never let a file name select a network protocol, playlist or arbitrary demuxer.
function input(path: string) {
	return ["-v", "error", "-protocol_whitelist", "file", "-f", /\.webm$/i.test(path) ? "matroska" : /\.(mp3|flac|wav)$/i.exec(path)?.[1].toLowerCase() ?? "mov"];
}

async function execute(tool: "ffprobe" | "ffmpeg", args: string[]) {
	if (running >= 4) throw Error("Media player busy. Try again.");
	running++;
	try {
		const { stdout } = await run(tool, args, {
			encoding: "buffer", windowsHide: true, timeout: 25000, maxBuffer: 1600000,
		});
		return stdout;
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === "ENOENT") throw Error("Install FFmpeg and ffprobe on the Paseo computer.");
		throw Error("Cannot decode this media file. Check the file and FFmpeg on the computer.");
	} finally { running--; }
}

export async function inspectMovie(path: string): Promise<Movie> {
	const sound = AUDIO.test(path);
	if ((!VIDEO.test(path) && !sound) || /^[\\/]{2}/.test(path)) throw Error("Choose a local video or audio file.");
	const info = await stat(path);
	if (!info.isFile() || !info.size) throw Error("Empty or missing media file.");
	const raw = await execute("ffprobe", [...input(path), "-show_entries", "format=duration:stream=codec_type,codec_name,pix_fmt", "-of", "json", path]);
	const meta: { format?: { duration?: string }; streams?: { codec_type: string; codec_name: string; pix_fmt?: string }[] } = JSON.parse(raw.toString("utf8"));
	const duration = Number(meta.format?.duration);
	if (sound) {
		const track = meta.streams?.find(s => s.codec_type === "audio");
		if (!track || !Number.isFinite(duration) || duration <= 0) throw Error("No playable audio track.");
		const audioType = /\.mp3$/i.test(path) ? "audio/mpeg" : /\.flac$/i.test(path) ? "audio/flac" :
			/\.wav$/i.test(path) ? "audio/wav" : "audio/mp4";
		return { path, audioType, duration, copy: false, audio: true, aac: false,
			original: info.size <= 128*1024*1024 && (audioType !== "audio/mp4" || track.codec_name === "aac"),
			size: info.size, modified: info.mtimeMs, used: Date.now() };
	}
	if (!Number.isFinite(duration) || duration <= 0 || !meta.streams?.some(s => s.codec_type === "video"))
		throw Error("This file has no playable video track.");
	const video = meta.streams.filter(s => s.codec_type === "video");
	const copy = video.length === 1 && video[0].codec_name === "h264" && video[0].pix_fmt === "yuv420p";
	const original = copy && /\.(mp4|m4v)$/i.test(path) && info.size <= 128*1024*1024 &&
		meta.streams.every(s => s.codec_type !== "audio" || s.codec_name === "aac");
	return { path, duration, copy, original, aac: meta.streams.find(s => s.codec_type === "audio")?.codec_name === "aac", audio: meta.streams.some(s => s.codec_type === "audio"), size: info.size, modified: info.mtimeMs, used: Date.now() };
}

type Pipe = {
	id: string; next: number; child: ChildProcessByStdio<null, Readable, null>;
	reader: AsyncIterator<Buffer>; pending: Buffer; done: Promise<boolean>; idle?: NodeJS.Timeout;
};

export function closeMovie(movie: Movie) {
	const p = movie.pipe;
	if (!p) return;
	delete movie.pipe;
	clearTimeout(p.idle);
	p.child.stdout.destroy();
	p.child.kill();
	return p.done;
}

function begin(movie: Movie, id: string, start: number): Pipe {
	closeMovie(movie);
	if (running >= 6) throw Error("Media player busy. Try again.");
	const args = ["-nostdin", ...input(movie.path), "-threads", "2",
		...(start ? ["-ss", String(start)] : []), "-copyts", "-start_at_zero", "-i", movie.path,
		...(movie.audioType ? ["-map", "0:a:0", "-vn"] : ["-map", "0:V:0", "-map", "0:a:0?"]), "-map_metadata", "-1", "-map_chapters", "-1",
		...(movie.audioType ? [] : movie.copy ? ["-c:v", "copy"] : ["-vf", "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
			"-c:v", "libx264", "-threads", "3", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-g", "48", "-crf", "21"]),
		...(movie.aac ? ["-c:a", "copy"] : ["-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "48000"]),
		"-movflags", "+frag_keyframe+empty_moov+default_base_moof" + (start ? "+delay_moov" : ""),
		"-frag_duration", "160000", "-flush_packets", "1", "-f", "mp4", "pipe:1"];
	const child = spawn("ffmpeg", args, { windowsHide: true, stdio: ["ignore","pipe","ignore"] });
	running++;
	const done = new Promise<boolean>(resolve => {
		child.once("error", () => resolve(false));
		child.once("close", code => { running--; resolve(code === 0); });
	});
	const pipe = { id, next: 0, child, reader: child.stdout[Symbol.asyncIterator](), pending: Buffer.alloc(0), done };
	movie.pipe = pipe;
	return pipe;
}

// Some WebViews support native MP4 but not MediaSource. Give those decoders
// the original MP4, including its complete sample tables, instead of fragments.
export async function readOriginal(movie: Movie, index: number) {
	const offset = index*600000;
	if (!movie.original || !Number.isSafeInteger(index) || index < 0 || offset >= movie.size)
		throw Error("Outside the video.");
	if (await realpath(movie.path) !== movie.path) throw Error("Media file changed. Reload it.");
	if (!index) closeMovie(movie);
	const file = await open(movie.path, "r");
	try {
		const stat = await file.stat();
		if (stat.size !== movie.size || stat.mtimeMs !== movie.modified) throw Error("Media file changed. Reload it.");
		const bytes = Buffer.alloc(Math.min(600000, movie.size-offset));
		for (let n=0;n<bytes.length;) {
			const result = await file.read(bytes,n,bytes.length-n,offset+n);
			if (!result.bytesRead) throw Error("Incomplete MP4.");
			n+=result.bytesRead;
		}
		movie.used=Date.now();
		return { text: bytes.toString("base64"), eof: offset+bytes.length === movie.size };
	} finally { await file.close(); }
}

// Reads share one muxer and one media timeline. When the phone stops pulling,
// stdout backpressure stops the producer without buffering the movie on the PC.
type Packet = { text: string; eof: boolean };
type Queue = {
	id: string; next: number; tail: Promise<Packet>;
	packets: Map<number, Promise<Packet>>;
};

// Several RPCs may be in flight. Only one reader may consume FFmpeg stdout.
// Preserve order even if a later request arrives before its neighbour.
export async function moviePart(movie: Movie, id: string, index: number, start: number): Promise<Packet> {
	if (!Number.isSafeInteger(index) || index < 0 || !Number.isFinite(start) || start < 0 || start >= movie.duration)
		throw Error("Outside the video.");
	if (!index) movie.queue = { id, next: 0, tail: Promise.resolve({text:"",eof:false}), packets: new Map() };
	const q = movie.queue;
	if (!q || q.id !== id || index > q.next+2 || index - (q.packets.keys().next().value ?? index) > 4)
		throw Error("Video stream expired.");
	while (q.next <= index) {
		const n = q.next++;
		q.tail = q.tail.then(previous => {
			if (movie.queue !== q) throw Error("Video stream replaced.");
			return previous.eof ? { text:"",eof:true } : readPacket(movie,id,n,start);
		});
		q.packets.set(n,q.tail);
	}
	const packet = q.packets.get(index);
	if (!packet) throw Error("Video stream expired.");
	try { return await packet; }
	finally {
		q.packets.delete(index);
		if (!q.packets.size && movie.queue === q) q.tail = q.tail.then(p => ({ text:"",eof:p.eof }),()=>({text:"",eof:true}));
	}
}

async function readPacket(movie: Movie, id: string, index: number, start: number) {
	if (!Number.isSafeInteger(index) || index < 0 || !Number.isFinite(start) || start < 0 || start >= movie.duration)
		throw Error("Outside the video.");
	if (!index) {
		const info = await stat(movie.path);
		if (await realpath(movie.path) !== movie.path || info.size !== movie.size || info.mtimeMs !== movie.modified)
			throw Error("Media file changed. Reload it.");
		if(movie.queue?.id !== id) throw Error("Video stream replaced.");
		begin(movie, id, start);
	}
	const p = movie.pipe;
	if (!p || p.id !== id || index !== p.next) throw Error("Video stream expired.");
	p.next++;
	movie.used = Date.now();
	clearTimeout(p.idle);
	p.idle = setTimeout(() => { if (movie.pipe === p) closeMovie(movie); }, 120000);
	const limit = movie.audioType ? (index ? 96000 : 24000) : index ? 600000 : 400000;
	const chunks: Buffer[] = [];
	let size = 0, eof = false;
	try {
		while (size < limit) {
			if (!p.pending.length) {
				const item = await p.reader.next();
				if (item.done) {
					if (!await p.done) throw Error("Cannot prepare this media file.");
					eof = true;
					break;
				}
				p.pending = item.value;
			}
			const n = Math.min(limit-size,p.pending.length);
			chunks.push(p.pending.subarray(0,n));
			size += n;
			p.pending = p.pending.subarray(n);
			if (size >= 32768 && !movie.copy && !movie.audioType) break;
		}
		if (movie.pipe !== p) throw Error("Video stream replaced.");
		if (eof) closeMovie(movie);
		return { text: Buffer.concat(chunks,size).toString("base64"), eof };
	} catch (error) {
		if (movie.pipe === p) closeMovie(movie);
		throw error;
	}
}
