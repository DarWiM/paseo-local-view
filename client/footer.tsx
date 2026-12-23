// A row under the last answer for each page or picture it names. The placement under a reply follows
// HTML Prototype Annotator, which finds HTML files in an answer and offers to open them
// (https://github.com/badyoung/html-prototype-annotator, MIT). No code is taken from it: it replaces
// the whole answer, and that would clash with plugins that draw answers themselves.
import { type PluginChatFooterItemProps, useAgent, useRpc } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { pageLinks } from "../shared/rpc";
import { useLabels } from "./i18n";

const FEW = 3;
const ICON = { html: "FileCode", image: "Image", web: "Globe" } as const;

export function PageRows({ agentId, theme, layout, openScreen }: PluginChatFooterItemProps) {
	const t = useLabels();
	const find = useRpc(pageLinks);
	const agent = useAgent(agentId, a => ({ busy: a.status === "running" || a.status === "initializing", at: a.lastActivityAt }));
	const [rows, setRows] = useState<Awaited<ReturnType<typeof find>>>([]);
	const [all, setAll] = useState(false);
	const phone = layout.platform !== "web", busy = agent?.busy ?? true;
	useEffect(() => {
		if (!phone || busy) return;
		let on = true;
		find({ agentId }).then(found => { if (on) { setRows(found); setAll(false); } }, () => {});
		return () => { on = false; };
	}, [agentId, busy, agent?.at, phone]);
	if (!phone || busy || !rows.length) return null;
	const { colors } = theme;
	return <View style={{ marginTop: 16, marginHorizontal: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface1, overflow: "hidden" }}>
		{(all || rows.length === FEW + 1 ? rows : rows.slice(0, FEW)).map((row, i) => <Pressable key={row.target} accessibilityRole="button" accessibilityLabel={row.label + " " + t("open")}
			onPress={() => openScreen({ screenId: "view", params: { u: row.target, a: agentId, t: row.label } })}
			style={({ pressed }) => ({ minHeight: 46, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
			<Icon name={ICON[row.kind]} size={18} color={colors.foregroundMuted} />
			<Text numberOfLines={1} ellipsizeMode="middle" style={{ flex: 1, color: colors.foreground, fontSize: 15 }}>{row.label}</Text>
			<Text style={{ color: colors.accent, fontSize: 15, fontWeight: "500" }}>{t("open")}</Text>
		</Pressable>)}
		{rows.length > FEW + 1 && <Pressable accessibilityRole="button" accessibilityState={{ expanded: all }} onPress={() => setAll(!all)}
			style={{ minHeight: 44, alignItems: "center", justifyContent: "center", borderTopWidth: 1, borderTopColor: colors.border }}>
			<Text style={{ color: colors.foregroundMuted, fontSize: 14 }}>{all ? t("less") : t("more") + " " + rows.length}</Text>
		</Pressable>}
	</View>;
}
