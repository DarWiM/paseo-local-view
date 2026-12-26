/** Host of the made-up address a file on the computer gets inside the viewer. */
export const FILE_HOST = "local.file";

export const HTML = /\.x?html?$/i;
export const IMAGE = /\.(?:png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i;
const EXT = "(?:x?html?|png|jpe?g|gif|webp|svg|avif|bmp)";

/** An http(s) address on this computer, or null. */
export function loopback(raw: string): URL | null {
	let url: URL;
	try { url = new URL(raw); } catch { return null; }
	if (url.protocol !== "http:" && url.protocol !== "https:") return null;
	return /^(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1?\]|[a-z0-9-]+\.localhost)$/i.test(url.hostname) ? url : null;
}

export interface Found { target: string; kind: "html" | "image" | "web" }

/** The pages and pictures a reply names, in the order it names them. */
export function findLinks(text: string): Found[] {
	const hits: { at: number; end: number; target: string }[] = [];
	const add = (pattern: RegExp) => {
		for (const m of text.matchAll(pattern)) {
			const at = m.index, end = at + m[0].length;
			// "1.png" at the end of `F:/my shots/1.png` is not a second file.
			if (!hits.some(hit => at < hit.end && end > hit.at)) hits.push({ at, end, target: m[1].trim() });
		}
	};
	add(/(https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]|[a-z0-9-]+\.localhost)(?::\d{1,5})?(?![\w.-])[^\s<>"'`)\]*]*)/gi);
	// Spaces are allowed only where something marks the end of the path.
	add(new RegExp("\\]\\(<?([^()<>\\n]+?\\." + EXT + ")(?:[?#][^)>\\s]*)?>?(?:\\s+\"[^\"]*\")?\\)", "gi"));
	add(new RegExp("[\"'`]([^\"'`\\n<>|*]{1,400}?\\." + EXT + ")[\"'`]", "gi"));
	add(new RegExp("(?:^|[\\s(:>])((?:[A-Za-z]:[\\\\/]|~?[\\\\/]|\\.{1,2}[\\\\/])?[^\\s\"'`<>()|*\\[\\]:]+\\." + EXT + ")(?![\\w/\\\\-])", "gim"));
	const seen = new Set<string>(), out: Found[] = [];
	for (const { target: raw } of hits.sort((a, b) => a.at - b.at)) {
		const web = loopback(raw);
		const target = web ? raw.replace(/[.,;:!?]+$/, "") : cleanPath(raw);
		if (!target) continue;
		const key = target.toLowerCase().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/$/, "");
		if (seen.has(key)) continue;
		seen.add(key);
		out.push({ target, kind: web ? "web" : HTML.test(target) ? "html" : "image" });
	}
	return out;
}

/** A path on the host from a link or a file URL. Null for a web address. */
export function cleanPath(raw: string): string | null {
	let path = raw.trim();
	if (/^(?:file|sandbox):/i.test(path)) path = path.replace(/^file:\/\/(?:localhost)?|^sandbox:/i, "");
	else if (/^[a-z][a-z0-9+.-]+:/i.test(path)) return null;
	if (/%[0-9a-f]{2}/i.test(path)) try { path = decodeURIComponent(path); } catch { /* A literal percent sign. */ }
	path = path.replace(/^\/(?=[A-Za-z]:[\\/])/, "");
	// Windows would sign in to the server that such a path names.
	return /^[\\/]{2}/.test(path) ? null : path || null;
}
