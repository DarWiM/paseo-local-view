import {pptxToHtml} from "@jvmr/pptx-to-html";
import clean from "dompurify";
import {pages,start} from "./common.js";

start(async bytes=>{
	const slides=await pptxToHtml(bytes);
	pages(slides.map(html=>{
		const frag=clean.sanitize(html,{RETURN_DOM_FRAGMENT:true,FORBID_TAGS:["iframe","object","style","form","foreignObject"],FORBID_ATTR:["href","xlink:href","srcset"]});
		return frag.firstElementChild;
	}));
});
