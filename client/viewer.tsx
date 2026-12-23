// The frame, the message loop between the page and the host, and reload by key follow Paseo Portal,
// client/web-viewer.tsx. https://github.com/zwpride/paseo-portal @ 968c6c3
// Copyright 2026 zwpride, Apache License 2.0. See LICENSE and licenses/paseo-portal-NOTICE.txt.
import { type PluginScreenProps, type PluginSubscriptionHandle, type PluginClientContext, useRpc } from "@getpaseo/plugin/client";

import { HtmlFrame, type HtmlFrameHandle, Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { FILE_HOST } from "../shared/links";
import { live, liveSend, more, openPage, pageFetch } from "../shared/rpc";
import { useLabels } from "./i18n";

type Theme = PluginScreenProps["theme"];
type Page = { key: number; session: string; url: string; title: string; html: string; csp: { resourceDomains: string[]; connectDomains: string[] } };
type Message = { localView?: 1; id?: string; op?: string; data?: any };

function shown(url: string) {
	try {
		const at = new URL(url);
		return at.host === FILE_HOST ? decodeURIComponent(at.pathname).replace(/^\/(?=[A-Za-z]:)/, "") : at.host + (at.pathname === "/" ? "" : at.pathname) + at.search;
	} catch { return url; }
}

export function Viewer({ theme, params, subscribe }: PluginScreenProps & { subscribe: PluginClientContext["subscribe"] }) {
	const [target, setTarget] = useState(params.u ?? "");
	useEffect(() => { if (params.u) setTarget(params.u); }, [params.u]);
	return target ? <PageView key={target} target={target} agentId={params.a} theme={theme} subscribe={subscribe} /> : <Ask theme={theme} open={setTarget} />;
}

function Ask({ theme, open }: { theme: Theme; open: (target: string) => void }) {
	const t = useLabels();
	const [text, setText] = useState("");
	const { colors } = theme;
	const go = () => { const value = text.trim(); if (value) open(/^[\w.-]+:\d+/.test(value) && !/^[A-Za-z]:[\\/]/.test(value) ? "http://" + value : value); };
	return <View style={{ flex: 1, padding: 16, gap: 10, backgroundColor: colors.surface0 }}>
		<Text style={{ color: colors.foregroundMuted, fontSize: 14, lineHeight: 20 }}>{t("hint")}</Text>
		<TextInput value={text} onChangeText={setText} onSubmitEditing={go} autoCapitalize="none" autoCorrect={false} keyboardType="url" returnKeyType="go"
			accessibilityLabel={t("home")} placeholder="localhost:3000" placeholderTextColor={colors.foregroundMuted}
			style={{ minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, fontSize: 16, color: colors.foreground, backgroundColor: colors.surface1 }} />
		<Pressable accessibilityRole="button" onPress={go} style={{ minHeight: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent }}>
			<Text style={{ color: colors.accentForeground, fontSize: 15, fontWeight: "600" }}>{t("open")}</Text>
		</Pressable>
	</View>;
}

function PageView({ target, agentId, theme, subscribe }: { target: string; agentId?: string; theme: Theme; subscribe: PluginClientContext["subscribe"] }) {
	const t = useLabels();
	const { colors } = theme;
	const read = useRpc(openPage), rest = useRpc(more), get = useRpc(pageFetch), send = useRpc(liveSend);
	const [page, setPage] = useState<Page | null>(null);
	const [busy, setBusy] = useState(true);
	const [failure, setFailure] = useState<string | null>(null);
	const [address, setAddress] = useState(target);
	const [errors, setErrors] = useState<string[]>([]);
	const [listing, setListing] = useState(false);
	const [trail, setTrail] = useState<string[]>([]);
	const frame = useRef<HtmlFrameHandle>(null);
	const channels = useRef(new Map<string, PluginSubscriptionHandle>());
	const turn = useRef(0);
	const session = useRef<string | undefined>(undefined);
	const current = useRef(target);

	const hangUp = useCallback(() => { for (const handle of channels.current.values()) handle(); channels.current.clear(); }, []);
	const load = useCallback(async (to: string, step: "new" | "replace" | "back" = "replace", form?: { type: string; body: string }) => {
		const mine = ++turn.current, from = current.current;
		setBusy(true); setFailure(null); setAddress(to);
		try {
			const got = await read({ target: to, agentId, session: session.current, form });
			let html = got.text;
			for (let next = got.more; next;) { const part = await rest({ more: next }); html += part.text; next = part.more; }
			if (mine !== turn.current) return;
			hangUp();
			session.current = got.session; current.current = got.url;
			setErrors([]); setListing(false); setAddress(got.url);
			if (step === "new") setTrail(old => [...old, from]);
			if (step === "back") setTrail(old => old.slice(0, -1));
			setPage({ key: mine, session: got.session, url: got.url, title: got.title, html, csp: got.csp });
		} catch (error) {
			if (mine === turn.current) setFailure(error instanceof Error ? error.message : String(error));
		} finally {
			if (mine === turn.current) setBusy(false);
		}
	}, [agentId, hangUp, read, rest]);
	useEffect(() => { void load(target); }, [target]);
	useEffect(() => () => { turn.current++; hangUp(); }, [hangUp]);

	const back = () => { const to = trail.at(-1); if (to) void load(to, "back"); };
	// Android's back gesture first walks back through the pages, then leaves the viewer.
	useEffect(() => {
		if (Platform.OS !== "android" || !trail.length) return;
		const hold = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; });
		return () => hold.remove();
	}, [trail]);
	const onMessage = (raw: unknown) => {
		const m = raw as Message;
		if (!page || m?.localView !== 1) return;
		const key = page.key, reply = (body: object) => { if (key === page.key) frame.current?.postMessage({ localView: 1, id: m.id, ...body }); };
		const answer = (job: Promise<unknown>) => void job.then(data => reply({ data }), error => reply({ error: error instanceof Error ? error.message : String(error) }));
		switch (m.op) {
			case "fetch": return answer(get({ session: page.session, ...m.data }));
			case "more": return answer(rest(m.data));
			case "go": return void load(m.data.url, m.data.replace ? "replace" : "new", m.data.form);
			case "at": current.current = m.data.url; return setAddress(m.data.url);
			case "back": return back();
			case "outside": return void Linking.openURL(m.data).catch(() => {});
			case "error": return setErrors(old => old.length < 50 && !old.includes(m.data) ? [...old, m.data] : old);
			case "send": return void send({ session: page.session, ...m.data }).catch(() => {});
			case "end": channels.current.get(m.id!)?.(); channels.current.delete(m.id!); return;
			case "live": {
				const event = (event: object) => reply({ op: "live", event });
				const handle = subscribe(live, { session: page.session, ...m.data }, event, { onClosed: () => event({ type: "close", code: 1006 }) });
				handle.ready.catch(() => { event({ type: "error" }); event({ type: "close", code: 1006 }); });
				channels.current.set(m.id!, handle);
			}
		}
	};

	const tool = (icon: string, label: string, press: () => void) =>
		<Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} hitSlop={2}
			style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
			<Icon name={icon} size={20} color={colors.foreground} />
		</Pressable>;
	return <View style={{ flex: 1, backgroundColor: colors.surface0 }}>
		<View style={{ flexDirection: "row", alignItems: "center", height: 44, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: colors.border }}>
			{trail.length > 0 && tool("ChevronLeft", t("back"), back)}
			<Text numberOfLines={1} ellipsizeMode="middle" style={{ flex: 1, minWidth: 0, paddingLeft: trail.length ? 4 : 16, color: colors.foregroundMuted, fontSize: 13 }}>{shown(address)}</Text>
			{errors.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={t("errors") + " " + errors.length} accessibilityState={{ expanded: listing }} onPress={() => setListing(!listing)}
				style={{ minWidth: 44, height: 44, flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "center" }}>
				<Icon name="TriangleAlert" size={16} color="#c98a2b" /><Text style={{ color: colors.foregroundMuted, fontSize: 13 }}>{errors.length}</Text>
			</Pressable>}
			{busy ? <View style={{ width: 44, alignItems: "center" }}><ActivityIndicator size="small" color={colors.foregroundMuted} /></View> : tool("RotateCw", t("reload"), () => void load(address))}
		</View>
		{listing && <ScrollView style={{ maxHeight: 180, flexGrow: 0, borderBottomWidth: 1, borderBottomColor: colors.border }} contentContainerStyle={{ padding: 12, gap: 8 }}>
			{errors.map(text => <Text key={text} selectable style={{ color: colors.foreground, fontSize: 13, lineHeight: 18 }}>{text}</Text>)}
		</ScrollView>}
		<View style={{ flex: 1, minHeight: 0, backgroundColor: page && !failure ? "#fff" : colors.surface0 }}>
			{failure ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 10 }}>
				<Icon name="FileX" size={28} color={colors.foregroundMuted} />
				<Text style={{ color: colors.foreground, fontSize: 16, fontWeight: "600" }}>{t("failed")}</Text>
				<Text selectable style={{ color: colors.foregroundMuted, fontSize: 14, lineHeight: 20, textAlign: "center" }}>{failure}</Text>
				<Pressable accessibilityRole="button" onPress={() => void load(address)} style={{ minHeight: 44, paddingHorizontal: 20, borderRadius: 10, justifyContent: "center", backgroundColor: colors.surface2 }}>
					<Text style={{ color: colors.foreground, fontSize: 15, fontWeight: "600" }}>{t("retry")}</Text>
				</Pressable>
			</View> : page ? <HtmlFrame key={page.key} ref={frame} html={page.html} csp={page.csp} fill scrollEnabled onMessage={onMessage} />
				: <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Text style={{ color: colors.foregroundMuted, fontSize: 14 }}>{t("loading")}</Text></View>}
		</View>
	</View>;
}
