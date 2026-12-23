import { defineRpc, defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";

// A large answer comes in pieces: `text` holds the first, and `more` names the rest.
const piece = { text: z.string(), more: z.string().nullable() };

export const openPage = defineRpc({
	name: "page.open",
	input: z.object({
		target: z.string().trim().min(1).max(4000),
		agentId: z.string().max(200).optional(),
		session: z.string().max(100).optional(),
		// What a form on the page before sends. Its answer is the next page.
		form: z.object({ type: z.string().max(300), body: z.string() }).optional(),
	}),
	output: z.object({
		session: z.string(), url: z.string(), title: z.string(), ...piece,
		csp: z.object({ resourceDomains: z.array(z.string()), connectDomains: z.array(z.string()) }),
	}),
});

export const more = defineRpc({ name: "page.more", input: z.object({ more: z.string().max(100) }), output: z.object(piece) });

export const pageFetch = defineRpc({
	name: "page.fetch",
	input: z.object({
		session: z.string().max(100), url: z.string().max(16000), from: z.string().max(16000), method: z.string().max(12),
		headers: z.record(z.string(), z.string()), body: z.string().nullable(), gzip: z.boolean(),
	}),
	output: z.object({ status: z.number(), statusText: z.string(), url: z.string(), headers: z.record(z.string(), z.string()), gzip: z.boolean(), ...piece }),
});

export const live = defineSubscription({
	name: "page.live",
	input: z.object({ session: z.string().max(100), id: z.string().max(100), kind: z.enum(["ws", "sse"]), url: z.string().max(16000), protocols: z.array(z.string().max(200)).max(10) }),
	event: z.object({ type: z.enum(["open", "message", "error", "close"]), name: z.string().optional(), data: z.string().optional(), binary: z.boolean().optional(), code: z.number().optional(), lastId: z.string().optional() }),
});

export const liveSend = defineRpc({
	name: "page.send",
	input: z.object({ session: z.string().max(100), id: z.string().max(100), data: z.string(), binary: z.boolean() }),
	output: z.object({ ok: z.boolean() }),
});

export const pageLinks = defineRpc({
	name: "page.links",
	input: z.object({ agentId: z.string().max(200) }),
	output: z.array(z.object({ target: z.string(), label: z.string(), kind: z.enum(["html", "image", "web"]) })),
});
