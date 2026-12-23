import type { PluginClientContext, PluginFilePanelProps, PluginScreenProps } from "@getpaseo/plugin/client";
import { PageRows } from "./client/footer";
import { messages } from "./client/i18n";
import { catchTaps } from "./client/taps";
import { Viewer } from "./client/viewer";

export default function contribute(client: PluginClientContext) {
	const title = messages.message("title");
	const View = (props: PluginScreenProps) => <Viewer {...props} subscribe={client.subscribe.bind(client)} />;
	const Panel = (props: PluginFilePanelProps) => <Viewer {...props} params={{ u: props.params.path }} subscribe={client.subscribe.bind(client)} />;
	const stops = [
		client.addScreen({ id: "view", title: params => params.t || title, Component: View }),
		catchTaps(url => client.openScreen({ screenId: "view", params: { u: url } })),
		client.addSlashCommand({
			name: "view", description: messages.message("slash"), argumentHint: messages.message("slashHint"), context: "agent",
			onSubmit: ctx => ctx.openScreen({ screenId: "view", params: { a: ctx.agent.id, ...(ctx.args.trim() ? { u: ctx.args.trim() } : {}) } }),
		}),
		client.addFilePanel?.({ id: "file", title, icon: "Globe", files: { extensions: ["html", "htm"] }, Component: Panel }),
		client.addChatFooterItem?.({ id: "pages", Component: PageRows }),
	];
	return async () => { for (const stop of stops.reverse()) await stop?.(); };
}
