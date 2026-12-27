import {renderAsync} from "docx-preview";
import clean from "dompurify";
import {pages,start} from "./common.js";

// WebKit can round collapsed half-point borders to zero at phone fit scales.
function protectHairlines(style) {
	for (const side of ["Top","Right","Bottom","Left"]) {
		const key = "border" + side + "Width";
		const width = style[key];
		if (/^[0-9.]+(?:pt|px)$/.test(width) && parseFloat(width) > 0)
			style[key] = "max(" + width + ", var(--lobi-line))";
	}
}

start(async bytes => {
	const body=document.createElement("div"), styles=document.createElement("div");
	await renderAsync(bytes,body,styles,{inWrapper:false,ignoreFonts:true,useBase64URL:true,
		renderAltChunks:false,renderComments:false,ignoreLastRenderedPageBreak:false});
	for (const style of styles.querySelectorAll("style")) {
		if (/@import|url\s*\(/i.test(style.textContent)) continue;
		document.head.append(style);
		for (const rule of style.sheet?.cssRules || []) {
			if (rule.selectorText && /\b(?:td|th|table)\b/.test(rule.selectorText)) protectHairlines(rule.style);
		}
	}
	clean.sanitize(body,{IN_PLACE:true,FORBID_TAGS:["iframe","object","style","form","foreignObject"],FORBID_ATTR:["href","xlink:href","srcset"]});
	for (const el of body.querySelectorAll("table[style],td[style],th[style]")) protectHairlines(el.style);
	pages([...body.querySelectorAll("section.docx")], (page,scale) => {
		page.style.setProperty("--lobi-line", (1.05 / scale) + "px");
	});
});
