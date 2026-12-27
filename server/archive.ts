import {realpath,stat} from "node:fs/promises";
import {isAbsolute} from "node:path";
import {buffer} from "node:stream/consumers";
import {crc32} from "node:zlib";
import { openPromise, type Entry } from "./zip.cjs";
import type {ArchiveItem} from "../shared/archive";
import {FILE_ORIGIN,type Session,mimeOf} from "./source";

function kind(entry:Entry):ArchiveItem["kind"]{
	const name=entry.fileName;
	if(name.endsWith("/"))return "folder";
	if(entry.isEncrypted())return "locked";
	if(![0,8].includes(entry.compressionMethod) || ((entry.externalFileAttributes>>>16)&0xf000)===0xa000)return "other";
	const limit=(/\.(png|jpe?g|gif|webp)$/i.test(name)?24:2)*1024*1024;
	if(entry.uncompressedSize>limit || entry.compressedSize>limit+65536)return "large";
	if(/\.(png|jpe?g|gif|webp)$/i.test(name))return "image";
	if(/\.(txt|log|md|markdown|csv|tsv|jsonc?|[cm]?[jt]sx?|py|css|html?|xml|ya?ml|sh|sql|ini|toml)$/i.test(name))return "text";
	return "other";
}

// Never resolve entry names against the filesystem. Only open the selected archive.
export async function readArchive({path,member,version}:{path:string;member?:string;version?:string}){
	if(!isAbsolute(path)||/^[\\/]{2}/.test(path)||!path.toLowerCase().endsWith(".zip"))throw Error("Invalid ZIP path");
	const file=await realpath(path);
	if(!file.toLowerCase().endsWith(".zip")||/^[\\/]{2}/.test(file))throw Error("Invalid ZIP target");
	const info=await stat(file);
	if(!info.isFile())throw Error("Invalid ZIP");
	const stamp=info.size+"-"+info.mtimeMs+"-"+info.ino;
	if(member!==undefined&&version!==stamp)throw Error("ZIP changed. Reload the archive.");
	const zip=await openPromise(file,{autoClose:false,strictFileNames:true});
	try{
		if(zip.entryCount>5000)throw Error("ZIP exceeds 5,000 entries.");
		const items:ArchiveItem[]=[],seen=new Set<string>();
		let selected:Entry|undefined,bytes=0;
		for await(const entry of zip.eachEntry()){
			const name=entry.fileName;
			bytes+=Buffer.byteLength(name);
			if(bytes>320000||name.length>1024||/[\x00-\x1f]|(^|\/)\.{1,2}(\/|$)|\/\//.test(name)||!name||seen.has(name))
				throw Error("Unsupported ZIP names.");
			seen.add(name);
			if(member===undefined)items.push({name,kind:kind(entry),size:entry.uncompressedSize});
			else if(name===member)selected=entry;
		}
		if(member===undefined)return {items,version:stamp};
		if(!selected||!["image","text"].includes(kind(selected)))throw Error("Preview unavailable.");
		const data=await buffer(await zip.openReadStreamPromise(selected));
		if(crc32(data)!==selected.crc32)throw Error("ZIP checksum mismatch.");
		if(kind(selected)==="image")return {items,version:stamp,image:data,mime:mimeOf(member)};
		const content=new TextDecoder("utf-8",{fatal:true}).decode(data);
		if(content.includes("\0"))throw Error("Binary file.");
		return {items,version:stamp,content};
	}finally{zip.close();}
}

// Archive names are display labels. Only opaque session URLs reach the WebView.
export async function archiveAlbum(session:Session,path:string,version:string,member:string){
	const current=await readArchive({path});
	if(current.version!==version)throw Error("ZIP changed. Reload the archive.");
	const folder=member.slice(0,member.lastIndexOf("/")+1);
	const names=current.items
		.filter(item=>item.kind==="image"&&item.name.startsWith(folder)&&!item.name.slice(folder.length).includes("/"))
		.map(item=>item.name.slice(folder.length));
	const order=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
	names.sort(order.compare);
	const index=names.indexOf(member.slice(folder.length));
	if(index<0)throw Error("Picture unavailable.");
	const prefix=FILE_ORIGIN+"/.lobi/"+session.id+"/";
	session.assets=new Map(names.map((name,i)=>[prefix+i,async()=>{
		const got=await readArchive({path,version,member:folder+name});
		if(!got.image||!got.mime)throw Error("Picture unavailable.");
		return {data:got.image,type:got.mime};
	}]));
	return {names,index,prefix};
}
