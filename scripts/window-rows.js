// Keep the full height scrollable and mount just the visible rows plus overscan.
export function windowRows(box,body,width,length,rowHeight,appendRow){
	function spacer(n){
		if(n<=0)return;
		const cell=body.insertRow().insertCell();
		cell.colSpan=width+1;
		cell.className="spacer";
		cell.style.height=n*rowHeight+"px";
	}
	let start=-1,end=-1;
	return ()=>{
		const top=Math.max(0,Math.floor(box.scrollTop/rowHeight));
		const visible=Math.ceil(box.clientHeight/rowHeight);
		if(start>=0 && (start===0||top>=start+6) && (end===length||top+visible<=end-6))return;
		start=Math.max(0,Math.min(length,top)-20);
		end=Math.min(length,top+visible+20);
		body.replaceChildren();
		spacer(start);
		for(let i=start;i<end;i++)appendRow(i);
		spacer(length-end);
	};
}
