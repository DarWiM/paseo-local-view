import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { imagePreview } from "./image-preview";
import { IMAGE } from "../shared/links";
import { FILE_ORIGIN, mimeOf, type Session } from "./source";

export async function album(session: Session, path: string) {
	const folder = dirname(path), selected = basename(path);
	if (!IMAGE.test(selected) || selected.startsWith(".")) throw Error("Choose a visible picture.");
	// A user can have permission to open one file without permission to list the directory.
	const entries = await readdir(folder, { withFileTypes: true }).catch(() => null);
	const names = entries?.filter(e => e.isFile() && !e.name.startsWith(".") && IMAGE.test(e.name)).map(e => e.name) ?? [selected];
	const order = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
	names.sort(order.compare);
	const index = names.indexOf(selected);
	if (index < 0) throw Error("Picture unavailable.");
	const assets: NonNullable<Session["assets"]> = new Map();
	const prefix = FILE_ORIGIN + "/.lobi/" + session.id + "/";
	for (const [i, name] of names.entries()) {
		assets.set(prefix + i, async () => {
			const file = join(folder, name);
			const info = await lstat(file);
			if (!info.isFile() || await realpath(file) !== file) throw Error("Picture unavailable.");
			if (/\.(?:hei[cf]|tiff?)$/i.test(file)) return imagePreview(file, info.size);
			if (info.size > 24 * 1024 * 1024) throw Error("24 MiB");
			return { type: mimeOf(name), data: await readFile(file) };
		});
	}
	session.assets = assets;
	return { names, index, prefix };
}
