import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const item = z.object({
	name:z.string(), size:z.number(), kind:z.enum(["folder","image","text","locked","large","other"])
});
export type ArchiveItem = z.infer<typeof item>;
export const archive = defineRpc({
	name:"archive.read",
	input:z.object({path:z.string().max(4000), member:z.string().max(1024).optional(), version:z.string().max(100).optional()}),
	output:z.object({items:z.array(item),version:z.string(),content:z.string().optional(),mime:z.string().optional(),more:z.string().nullable().optional()})
});
