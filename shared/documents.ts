import { HTML, OFFICE, PDF } from "./links";
export const textExtensions = ["csv","tsv","md","markdown","txt","log","js","jsx","mjs","cjs","ts","tsx","py","css","sh","bash","zsh","sql","xml","json","jsonc","yaml","yml"];
export function documentGroup(name:string) {
	if(HTML.test(name))return "web";
	if(PDF.test(name)||OFFICE.test(name))return "office";
	if(!name.includes("."))return null;
	const ext=name.split(".").pop()?.toLowerCase();
	if(ext==="zip")return "archive";
	if(ext&&textExtensions.includes(ext))return "text";
	return null;
}
