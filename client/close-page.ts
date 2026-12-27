import type { PluginWorkspaceLayout } from "@getpaseo/plugin/client";

// A delayed dismiss can arrive after the user has already changed tabs.
// Never recreate an agent from a saved page parameter when closing.
export function closePage(layout: PluginWorkspaceLayout, id: string, agentId?: string) {
	const state = layout.get();
	if (state.focusedTabId !== id) return;
	const page = state.tabs.find(t => t.id === id);
	if (!page || page.modified || page.panelId !== "local-view/page") return;
	const chat = agentId && page.paneId !== null && state.tabs.find(t =>
		t.paneId === page.paneId && t.panelId === "paseo/agent" && t.params.agentId === agentId);
	if (chat) layout.focus(chat.id);
	layout.close(id);
}
