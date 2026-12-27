import type { PluginWorkspaceLayoutState as Layout } from "@getpaseo/plugin/client";
import { cleanPath, HTML, IMAGE } from "../shared/links";

// A link opens a fresh sheet over the chat. Never claim existing tabs, the
// Explorer's files, line targets, or another agent's sheet.
export function chatPreview(prev: Layout, next: Layout, agentId: string) {
	if (prev.explorer.visible || next.explorer.visible || !prev.focusedTabId) return;
	const chat = prev.tabs.find(t => t.id === prev.focusedTabId);
	if (chat?.panelId !== "paseo/agent" || chat.params.agentId !== agentId) return;
	const active = next.panes.find(p => p.id === next.focusedPaneId)?.activeTabId;
	if (active !== chat.id || prev.tabs.some(t => t.id === next.focusedTabId)) return;
	const tab = next.tabs.find(t => t.id === next.focusedTabId);
	if (!tab || tab.paneId !== null || tab.panelId !== "paseo/file" || tab.modified || tab.params.lineStart != null) return;
	const path = tab.params.path;
	if (typeof path !== "string") return;
	// Even when another plugin renders the message, we see the actual file sheet.
	if (/(?:^|[\\/])(?:[\u200b\u2060\ufeff]|%e2%80%8b|%e2%81%a0|%ef%bb%bf)|(?:[\u200b\u2060\ufeff]|%e2%80%8b|%e2%81%a0|%ef%bb%bf)$/i.test(path))
		return {id:tab.id,path,kind:"repair" as const};
	const local = cleanPath(path);
	if (!local) return;
	if (IMAGE.test(path)) return {id: tab.id, path, kind:"photo" as const};
	if (HTML.test(local)) return {id: tab.id, path:local, kind:"html" as const};
}
