// This cache belongs to a single plugin instance, never the shared host or a web page.
const recent = new Map<string,Record<string,string|number>>();
export function rememberPosition(key:string, data:unknown) {
	if(!data||typeof data!=="object")return;
	const saved:Record<string,string|number>={};
	for(const [name,value] of Object.entries(data)){
		if(["page","offset","time","x","y","zoom","current"].includes(name) && typeof value==="number" && Number.isFinite(value) && value>=0)
			saved[name]=value;
		if(name==="selected"&&typeof value==="string"&&/^[A-Z]{1,4}\d{1,7}$/.test(value))saved[name]=value;
	}
	if(!Object.keys(saved).length)return;
	recent.delete(key);
	recent.set(key,saved);
	if(recent.size>100)recent.delete(recent.keys().next().value!);
}
export function lastPosition(key:string){return recent.get(key);}
