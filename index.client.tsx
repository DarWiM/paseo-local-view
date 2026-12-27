import type { PluginClientContext, PluginFilePanelProps, PluginScreenProps, PluginWorkspacePanelProps } from "@getpaseo/plugin/client";
import { useWorkspaceLayout } from "@getpaseo/plugin/client";
import { useEffect, useMemo } from "react";
import { z } from "zod";
import { messages } from "./client/i18n";
import { catchTaps } from "./client/taps";
import { Viewer } from "./client/viewer";

// The Lobi mark: a phone in front of a laptop.
const MARK = { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="30 24 212 206"><rect x="84" y="104" width="126" height="106" rx="20" fill="#A9B4CC"/><rect x="70" y="198" width="164" height="22" rx="11" fill="#8492B2"/><rect x="38" y="34" width="84" height="186" rx="26" fill="#FF5A52"/></svg>' };

const PAGE = z.object({ path: z.string().min(1).max(4000), agentId: z.string().max(200).optional() });

export default function contribute(client: PluginClientContext) {
	const title = messages.message("title");
	const View = (props: PluginScreenProps) => <Viewer {...props} subscribe={client.subscribe.bind(client)} />;
	const Panel = (props: PluginFilePanelProps) => <Viewer {...props} params={{ u: props.file.path }} subscribe={client.subscribe.bind(client)} />;
	const Page = ({ params, ...props }: PluginWorkspacePanelProps<z.output<typeof PAGE>>) => {
		const { setTitle } = props.tab;
		useEffect(() => { setTitle(params.path.split(/[\\/]/).pop() || null); }, [params.path, setTitle]);
		const tabs = useWorkspaceLayout(props.workspaceId), tabId = props.tab.id, compact = props.layout.compact;
		const exit = useMemo(() => compact ? {
			shown: () => tabs.get().focusedTabId === tabId,
			go: () => {
				// Back to the chat the page came from, not to whichever tab is next.
				if (params.agentId) try { tabs.open({ panelId: "paseo/agent", params: { agentId: params.agentId } }); } catch { /* The chat is gone. */ }
				tabs.close(tabId);
			},
		} : undefined, [compact, tabs, tabId, params.agentId]);
		return <Viewer {...props} exit={exit} params={{ u: params.path, ...(params.agentId ? { a: params.agentId } : {}) }} subscribe={client.subscribe.bind(client)} />;
	};
	const addPage = () => {
		// The other ways to open a page must keep working if a Paseo version refuses this one.
		try { return client.addWorkspacePanel({ id: "page", title, icon: MARK, params: PAGE, identity: params => params.path, Component: Page }); }
		catch (error) { console.warn("[Lobi] The page panel is not available:", error); }
	};
	const stops = [
		client.addScreen({ id: "view", title: params => params.t || title, Component: View }),
		catchTaps(url => client.openScreen({ screenId: "view", params: { u: url } })),
		client.addSlashCommand({
			name: "view", description: messages.message("slash"), argumentHint: messages.message("slashHint"), context: "agent",
			onSubmit: ctx => ctx.openScreen({ screenId: "view", params: { a: ctx.agent.id, ...(ctx.args.trim() ? { u: ctx.args.trim() } : {}) } }),
		}),
		client.addFilePanel?.({ id: "file", title, icon: MARK, files: { extensions: ["html", "htm", "pdf", "mp4", "m4v", "mov", "webm"] }, Component: Panel }),
		// For other plugins: workspace.open({ panelId: "local-view/page", params: { path } }) always shows the page
		// here. "paseo/file" follows the "Open .html files with" choice saved on each device instead.
		addPage(),
	];
	return async () => { for (const stop of stops.reverse()) await stop?.(); };
}
