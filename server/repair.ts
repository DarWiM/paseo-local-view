import { lstat, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { AUDIO, IMAGE, VIDEO, trimLinkBoundary } from "../shared/links";
import { documentGroup } from "../shared/documents";
import { inside } from "./source";

// A file sheet may already have the workspace prepended to the Markdown URL.
// Never guess by basename, or strip characters within a real filename.
export async function repairMissingLink(raw: string, cwd: string | null) {
	if (!cwd || !isAbsolute(cwd) || /^[\\/]{2}/.test(cwd) || /^[\\/]{2}/.test(raw) ||
		/[\0\r\n]|(?:^|[\\/])\.\.(?:[\\/]|$)/.test(raw)) return null;
	const original = resolve(cwd,raw);
	if (!inside(cwd,original)) return null;
	const rel = relative(cwd,original);
	const fixed = trimLinkBoundary(rel);
	if (!fixed || fixed === rel || /^(?:[\\/]|[a-z]:)|[:\0]|(?:^|[\\/])\.\.?(?:[\\/]|$)/i.test(fixed)) return null;
	if (!documentGroup(fixed) && !IMAGE.test(fixed) && !AUDIO.test(fixed) && !VIDEO.test(fixed)) return null;
	try {
		await lstat(original);
		return null;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "ENOENT") return null;
	}
	try {
		const path = resolve(cwd,fixed);
		if (!inside(cwd,path) || !inside(await realpath(cwd),await realpath(path))) return null;
		return (await stat(path)).isFile() ? path : null;
	} catch { return null; }
}
