import type { PluginFilePanelProps } from "@getpaseo/plugin/client";

type File = Pick<PluginFilePanelProps["file"], "extension" | "readText" | "writeText">;

// Only accept a single checkbox marker, never a replacement document from a frame.
export async function writeTask(file: File, original: string, offset: number, checked: boolean) {
	if (!/^(?:md|markdown)$/i.test(file.extension) || !Number.isSafeInteger(offset) ||
		offset < 3 || offset >= original.length || original.includes("\uFFFD")) throw Error("invalid");
	const before = original.slice(original.lastIndexOf("\n", offset) + 1, offset);
	if (!/^[ \t>]*(?:[-+*]|\d{1,9}[.)])[ \t]+\[$/.test(before) ||
		!/^[ xX]\](?:\s|$)/.test(original.slice(offset,offset+3)) ||
		(original[offset] !== " ") === checked) throw Error("invalid");
	const next = original.slice(0,offset) + (checked ? "x" : " ") + original.slice(offset+1);
	// The file handle may have observed a newer version since this frame rendered.
	if (await file.readText() !== original) throw Error("changed");
	await file.writeText(next);
	return next;
}
