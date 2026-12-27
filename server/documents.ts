import { basename } from "node:path";
import { stat } from "node:fs/promises";
import { documentGroup } from "../shared/documents";
import { cleanPath } from "../shared/links";
import { resolvePath } from "./source";

export async function inspectDocument(input:string,cwd:string|null) {
	const path=cleanPath(input);
	if(!path||!documentGroup(path))throw Error("Choose a local document.");
	const file=resolvePath(path,cwd), name=basename(file);
	const info=await stat(file);
	if(!info.isFile())throw Error("Not a file");
	return {path:file,name,size:info.size,modified:info.mtimeMs};
}
