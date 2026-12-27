import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { realpath, stat } from "node:fs/promises";
import { promisify } from "node:util";
import { FILE_ORIGIN, type Session } from "./source";

const run = promisify(execFile);
let active = 0;

async function poppler(tool: "pdfinfo" | "pdftoppm", args: string[]) {
	if (active >= 6) throw Error("PDF preview busy. Try again.");
	active++;
	try {
		const { stdout } = await run(tool, args, {
			encoding: "buffer", windowsHide: true, timeout: 20000, maxBuffer: 6 * 1024 * 1024,
			env: { ...process.env, LC_ALL: "C" },
		});
		return stdout;
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code === "ENOENT") throw Error("Install Poppler (pdfinfo and pdftoppm) on the Paseo computer.");
		throw Error("Cannot open this PDF. Check that it is readable and unlocked.");
	} finally { active--; }
}

export async function pdfPage(session: Session, path: string) {
	const info = await stat(path);
	if (!info.isFile() || !/\.pdf$/i.test(path)) throw Error("Choose a PDF file.");
	const summary = (await poppler("pdfinfo", ["-f","1","-l","5000",path])).toString("utf8");
	const pages = Number(/^Pages:\s+(\d+)/m.exec(summary)?.[1]);
	if (!Number.isInteger(pages) || pages < 1 || pages > 5000) throw Error("PDF preview supports 1 to 5000 pages.");
	const ratios = pageRatios(summary);
	const prefix = FILE_ORIGIN + "/.lobi/" + randomUUID() + "/";
	const assets: NonNullable<Session["assets"]> = new Map();
	session.assets = assets;
	const markup: string[] = [];
	for (let i=1;i<=pages;i++) {
		const url = prefix + i + ".jpg";
		assets.set(url, async () => {
			const current = await stat(path);
			if (current.size !== info.size || current.mtimeMs !== info.mtimeMs || await realpath(path) !== path)
				throw Error("PDF changed. Reload it.");
			const page = String(i);
			const data = await poppler("pdftoppm", ["-singlefile","-f",page,"-l",page,"-scale-to","1600","-jpeg",path]);
			if (data[0] !== 255 || data[1] !== 216) throw Error("Cannot draw PDF page.");
			return { type:"image/jpeg", data };
		});
		markup.push(`<img id="page=${i}" style="aspect-ratio:auto ${ratios.get(i) ?? "1 / 1.414"}" data-lobi-src="${url}" alt="${i} / ${pages}">`);
	}
	return `<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
body{margin:0;background:#252627}img{display:block;width:100%;height:auto;max-width:1200px;margin:0 auto 8px;background:white;color:#444}
</style></head><body>${markup.join("")}</body></html>`;
}

// Covers and spreads often have different dimensions. Reserve each page's
// own space before its image arrives, so scrolling doesn't jump.
export function pageRatios(summary: string) {
	const ratios = new Map<number,string>();
	for (const m of summary.matchAll(/^Page(?:[ \t]+(\d+))?[ \t]+size:[ \t]+([\d.]+) x ([\d.]+)/gm)) {
		const w = Number(m[2]), h = Number(m[3]);
		if (w > 0 && h > 0) ratios.set(Number(m[1] ?? 1), w+" / "+h);
	}
	for (const m of summary.matchAll(/^Page(?:[ \t]+(\d+))?[ \t]+rot:[ \t]+(-?\d+)/gm)) {
		const i = Number(m[1] ?? 1), ratio = ratios.get(i);
		if (ratio && Math.abs(Number(m[2])) % 180 === 90) ratios.set(i, ratio.split(" / ").reverse().join(" / "));
	}
	return ratios;
}
