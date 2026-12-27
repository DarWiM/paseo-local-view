import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { isAbsolute, join } from "node:path";
import { readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";

export function configuredHelper() {
	const home = process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo");
	try {
		const path = process.env.LOBI_CLOUDFLARED?.trim() ||
			readFileSync(join(home, "plugin-settings", "local-view", "cloudflared-path.txt"), "utf8").trim();
		return isAbsolute(path) && statSync(path).isFile() ? path : undefined;
	} catch { return undefined; }
}

// The fragment stays out of HTTP request URLs. Only an authenticated POST spends it.
const landing = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>Lobi</title><style>body{margin:0;font:16px system-ui}iframe{border:0;width:100%;height:100dvh;display:block}p{padding:24px}</style>
<p>Opening Lobi…</p><script>
(async()=>{
 const key=location.hash.slice(1);
 history.replaceState(null,"","/");
 try {
  if(!key) throw Error();
  const r=await fetch("/take",{method:"POST",headers:{"X-Lobi":key},credentials:"omit",redirect:"error"});
  if(!r.ok) throw Error();
  const f=document.createElement("iframe");
  f.sandbox="allow-scripts";
  f.srcdoc='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; script-src &apos;unsafe-inline&apos; blob:; img-src data: blob:; font-src data:; base-uri &apos;none&apos;">'+await r.text();
  document.body.replaceChildren(f);
 } catch { document.querySelector("p").textContent="This link expired. Open a new one in Lobi."; }
})();
</script>`;

export async function serveOnce(html: string, signal: AbortSignal, lifetime = 60_000) {
	let key = randomBytes(32).toString("hex");
	let spent = false;
	const server = createServer((req, res) => {
		res.setHeader("Cache-Control", "no-store");
		res.setHeader("Referrer-Policy", "no-referrer");
		res.setHeader("X-Content-Type-Options", "nosniff");
		res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; frame-src 'self'; connect-src 'self'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; base-uri 'none'");
		if (req.method === "GET" && req.url === "/") {
			res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"}).end(landing);
		} else if (!spent && req.method === "POST" && req.url === "/take" && req.headers["x-lobi"] === key) {
			spent = true;
			res.writeHead(200, {"Content-Type":"text/plain; charset=utf-8"}).end(html);
			html = "";
		} else res.writeHead(404).end();
	});
	function close() {
		clearTimeout(timer);
		signal.removeEventListener("abort", close);
		server.close();
		server.closeAllConnections();
	}
	if (signal.aborted) throw Error("Cancelled");
	await new Promise<void>((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", resolve);
	});
	let timer = setTimeout(close, lifetime);
	signal.addEventListener("abort", close, { once: true });
	if (signal.aborted) close();
	const addr = server.address();
	if (!addr || typeof addr === "string") throw Error("No listener");
	function renew(copy: string) {
		if (!server.listening || signal.aborted) throw Error("Tunnel closed");
		// A new confirmation revokes any unclaimed link immediately.
		key = randomBytes(32).toString("hex");
		html = copy;
		spent = false;
		timer.refresh();
		return key;
	}
	return { server, key, renew, origin: "http://127.0.0.1:" + addr.port };
}

// Registration can precede DNS propagation. Avoid caching a negative lookup on the phone.
async function waitForLanding(url: string, signal: AbortSignal) {
	await new Promise(resolve => setTimeout(resolve, 5000));
	while (!signal.aborted) {
		try {
			const response = await fetch(url, { redirect: "error", signal });
			if (response.ok && await response.text() === landing) return;
		} catch { /* DNS or the edge may still be starting. */ }
		await new Promise(resolve => setTimeout(resolve, 600));
	}
	throw Error("Tunnel stopped");
}

export async function browserLink(html: string, controller: AbortController, exe = configuredHelper(),
	onReady?: (next: (copy: string) => string) => void) {
	if (!exe || !isAbsolute(exe)) throw Error("Missing cloudflared");
	const { server, key, renew, origin } = await serveOnce(html, controller.signal);
	return new Promise<string>((resolve, reject) => {
		const child = spawn(exe, ["tunnel", "--no-autoupdate", "--url", origin], {
			windowsHide: true, stdio: ["ignore", "ignore", "pipe"],
		});
		const fail = () => { controller.abort(); reject(Error("Tunnel unavailable")); };
		const timeout = setTimeout(fail, 20_000);
		server.once("close", () => { clearTimeout(timeout); child.kill(); fail(); });
		child.once("error", fail);
		child.once("exit", fail);
		let checking = false;
		let tail = "", url = "";
		child.stderr.setEncoding("utf8").on("data", chunk => {
			tail = (tail + chunk).slice(-4096);
			url ||= tail.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com(?=\s)/)?.[0] ?? "";
			if (!checking && url && /Registered tunnel connection/.test(tail)) {
				checking = true;
				void waitForLanding(url, controller.signal).then(() => {
					clearTimeout(timeout);
					if (controller.signal.aborted) return;
					onReady?.(copy => url + "/#" + renew(copy));
					resolve(url + "/#" + key);
				}, fail);
			}
		});
	});
}
