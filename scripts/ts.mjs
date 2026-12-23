// Lets Node run the plugin's own TypeScript: the source imports files without an extension.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
registerHooks({ resolve(name, context, next) {
	if (name.startsWith(".") && context.parentURL?.endsWith(".ts")) {
		const at = new URL(name + ".ts", context.parentURL);
		if (existsSync(fileURLToPath(at))) return next(at.href, context);
	}
	return next(name, context);
} });
