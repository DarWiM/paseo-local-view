// The frame, the message loop between the page and the host, and reload by key follow Paseo Portal,
// client/web-viewer.tsx. https://github.com/zwpride/paseo-portal @ 968c6c3
// Copyright 2026 zwpride, Apache License 2.0. See LICENSE and licenses/paseo-portal-NOTICE.txt.
import { type PluginScreenProps, type PluginSubscriptionHandle, type PluginClientContext, useRpc } from "@getpaseo/plugin/client";

import { HtmlFrame, type HtmlFrameHandle, Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Modal, SafeAreaView, StatusBar, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { FILE_HOST } from "../shared/links";
import { browser, live, liveSend, more, openPage, pageFetch, videoPart, videoTiming } from "../shared/rpc";
import { useLabels } from "./i18n";

type Theme = PluginScreenProps["theme"];
type Page = { pdf?: boolean; video?: boolean; snapshot: string | null; key: number; session: string; url: string; title: string; html: string; csp: { resourceDomains: string[]; connectDomains: string[] } };
type Message = { localView?: 1; id?: string; op?: string; data?: any };

function shown(url: string) {
	try {
		const at = new URL(url);
		return at.host === FILE_HOST ? decodeURIComponent(at.pathname).replace(/^\/(?=[A-Za-z]:)/, "") : at.host + (at.pathname === "/" ? "" : at.pathname) + at.search;
	} catch { return url; }
}

/** The way out of a page that is a tab on a phone, where nothing else on the screen closes it. */
export interface Exit { shown(): boolean; go(): void }

export function Viewer({ theme, params, subscribe, exit }: PluginScreenProps & { subscribe: PluginClientContext["subscribe"]; exit?: Exit }) {
	const [target, setTarget] = useState(params.u ?? "");
	useEffect(() => { if (params.u) setTarget(params.u); }, [params.u]);
	return target ? <PageView key={target} target={target} agentId={params.a} theme={theme} subscribe={subscribe} exit={exit} /> : <Ask theme={theme} open={setTarget} />;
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

function PageView({ target, agentId, theme, subscribe, exit }: { target: string; agentId?: string; theme: Theme; subscribe: PluginClientContext["subscribe"]; exit?: Exit }) {
	const t = useLabels();
	const { colors } = theme;
	const segment = useRpc(videoPart);
	const timing = useRpc(videoTiming);
	const launch = useRpc(browser);
	const [full, setFull] = useState(false);
	const pending = useRef<(() => void) | null>(null);
	const restore = useRef<{ key: number; data: unknown } | null>(null);
	const [prompt, setPrompt] = useState(false);
	const [opening, setOpening] = useState(false);
	const [notice, setNotice] = useState("");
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
	// A full-screen WebView remount can reuse recently viewed PDF pages and embedded photos.
	const recent = useRef(new Map<string, ReturnType<typeof get>>());
	const turn = useRef(0);
	const session = useRef<string | undefined>(undefined);
	const current = useRef(target);

	const hangUp = useCallback(() => { for (const handle of channels.current.values()) handle(); channels.current.clear(); }, []);
	const load = useCallback(async (to: string, step: "new" | "replace" | "back" = "replace", form?: { type: string; body: string }) => {
		pending.current = null; restore.current = null;
		const mine = ++turn.current, from = current.current;
		setPrompt(false); setNotice(""); setBusy(true); setFailure(null); setAddress(to);
		try {
			const got = await read({ target: to, agentId, session: session.current, form });
			let html = got.text;
			for (let next = got.more; next;) { const part = await rest({ more: next }); html += part.text; next = part.more; }
			if (mine !== turn.current) return;
			hangUp();
			recent.current.clear();
			session.current = got.session; current.current = got.url;
			setErrors([]); setListing(false); setAddress(got.url);
			if (step === "new") setTrail(old => [...old, from]);
			if (step === "back") setTrail(old => old.slice(0, -1));
			setPage({ pdf: got.pdf, video: got.video, snapshot: got.snapshot, key: mine, session: got.session, url: got.url, title: got.title, html, csp: got.csp });
		} catch (error) {
			if (mine === turn.current) setFailure(error instanceof Error ? error.message : String(error));
		} finally {
			if (mine === turn.current) setBusy(false);
		}
	}, [agentId, hangUp, read, rest]);
	useEffect(() => { void load(target); }, [target]);
	useEffect(() => () => { turn.current++; hangUp(); }, [hangUp]);

	// Moving between the sheet and a native modal remounts the WebView.
	// Only keep transient view state for the very same page, never in the browser copy.
	const resize = (next: boolean) => {
		if (pending.current) return;
		const finish = () => {
			if (pending.current !== finish) return;
			pending.current = null;
			hangUp();
			setPrompt(false); setListing(false); setNotice(""); setFull(next);
		};
		pending.current = finish;
		if (!page || failure || busy) return finish();
		setTimeout(finish, 300);
		frame.current?.postMessage({ localView: 1, op: "captureView" });
	};
	useEffect(() => () => { pending.current = null; restore.current = null; }, []);
	const back = () => { const to = trail.at(-1); if (to) void load(to, "back"); };
	// Android's back gesture first walks back through the pages, then leaves the viewer.
	useEffect(() => {
		if (full || Platform.OS !== "android" || !trail.length && !exit) return;
		const hold = BackHandler.addEventListener("hardwareBackPress", () => {
			// A tab behind another one stays mounted, and the gesture is not for it.
			if (exit && !exit.shown()) return false;
			if (trail.length) back(); else exit?.go();
			return true;
		});
		return () => hold.remove();
	}, [trail, exit, full]);
	const onMessage = (raw: unknown) => {
		const m = raw as Message;
		if (!page || m?.localView !== 1) return;
		const key = page.key, reply = (body: object) => { if (key === turn.current) frame.current?.postMessage({ localView: 1, id: m.id, ...body }); };
		const answer = (job: Promise<unknown>) => void job.then(data => reply({ data }), error => reply({ error: error instanceof Error ? error.message : String(error) }));
		switch (m.op) {
			case "videoTiming":
				if (key === turn.current && page.video) void timing({ ...m.data, session: page.session }).catch(()=>{});
				return;
			case "videoPart":
				if (key !== turn.current || !page.video || !Number.isSafeInteger(m.data?.index) || m.data.index < 0) return;
				return answer(segment({ session: page.session, index: m.data.index, start: m.data.start, stream: m.data.stream, original: m.data.original }));
			case "viewState":
				if (pending.current && page.key === turn.current) {
					restore.current = { key, data: m.data };
					pending.current();
				}
				return;
			case "viewReady":
				if (restore.current?.key === key) {
					frame.current?.postMessage({ localView: 1, op: "restoreView", data: restore.current.data });
					restore.current = null;
				}
				return;
			case "fetch": {
				const request = { ...m.data, session: page.session };
				if (request.method !== "GET" || !/\/\.lobi\/[a-f0-9-]{36}\/\d+(?:\.jpg)?$/.test(request.url)) return answer(get(request));
				const cache = recent.current, url = request.url;
				const hit = cache.get(url);
				if (hit) return answer(hit);
				const task = get(request);
				if (cache.size >= 8) cache.delete(cache.keys().next().value!);
				cache.set(url,task);
				const discard = () => { if (cache.get(url) === task) cache.delete(url); };
				void task.then(r => { if (r.more || r.status !== 200) discard(); }, discard);
				return answer(task);
			}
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

	const openBrowser = async () => {
		if (!page?.snapshot || opening) return;
		setPrompt(false); setOpening(true); setNotice("");
		try {
			const { url } = await launch({ session: page.session, snapshot: page.snapshot });
			if (page.key !== turn.current) return;
			if (!url) setNotice(t("expired"));
			else await Linking.openURL(url);
		} catch { if (page.key === turn.current) setNotice(t("unavailable")); }
		finally { setOpening(false); }
	};
	const tool = (icon: string, label: string, press: () => void) =>
		<Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} hitSlop={2}
			style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: pressed ? colors.surface2 : "transparent" })}>
			<Icon name={icon} size={20} color={colors.foreground} />
		</Pressable>;
	const content = (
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
	);
	if (full) return <Modal visible presentationStyle="fullScreen" animationType="none"
		supportedOrientations={["portrait", "landscape"]} onRequestClose={() => resize(false)}>
		<SafeAreaView style={{ flex: 1, backgroundColor: colors.surface0 }}>
			<View style={{ flex: 1, marginTop: Platform.OS === "android" ? StatusBar.currentHeight ?? 32 : 0,
				marginBottom: Platform.OS === "android" ? 24 : 0 }}>
				{content}
				<Pressable accessibilityRole="button" accessibilityLabel={t("shrink")} onPress={() => resize(false)}
					style={{ position: "absolute", top: 6, right: 8, width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: "rgba(20,24,33,0.76)" }}>
					<Icon name="X" size={20} color="#fff" />
				</Pressable>
			</View>
		</SafeAreaView>
	</Modal>;
	return <View style={{ flex: 1, backgroundColor: colors.surface0 }}>
		<View style={{ flexDirection: "row", alignItems: "center", height: 44, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: colors.border }}>
			{exit && tool("X", t("close"), exit.go)}
			{trail.length > 0 && tool("ChevronLeft", t("back"), back)}
			<Text numberOfLines={1} ellipsizeMode="middle" style={{ flex: 1, minWidth: 0, paddingLeft: trail.length || exit ? 4 : 16, color: colors.foregroundMuted, fontSize: 13 }}>{shown(address)}</Text>
			{errors.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={t("errors") + " " + errors.length} accessibilityState={{ expanded: listing }} onPress={() => setListing(!listing)}
				style={{ minWidth: 44, height: 44, flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "center" }}>
				<Icon name="TriangleAlert" size={16} color="#c98a2b" /><Text style={{ color: colors.foregroundMuted, fontSize: 13 }}>{errors.length}</Text>
			</Pressable>}
			{page && !busy && !failure && !opening && Platform.OS !== "web" &&
				<Pressable accessibilityRole="button" onPress={() => resize(true)} accessibilityLabel={t("full")}
					style={{ flexShrink: 0, minHeight: 44, paddingHorizontal: 8, justifyContent: "center" }}>
					<Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "600", color: colors.foreground }}>{t("full")}</Text>
				</Pressable>}
			{!busy && !failure && !page?.video && !page?.pdf && (page?.snapshot || Platform.OS === "ios" || Platform.OS === "android") &&
				<Pressable accessibilityRole="button" accessibilityLabel={t("browser")} accessibilityState={{ expanded: prompt, busy: opening }}
					disabled={opening} onPress={() => {
						if (!page?.snapshot) { setNotice(page && page.html.length > 4_000_000 ? t("tooLarge") : t("unavailable")); return; }
						setNotice(""); setPrompt(!prompt);
					}}
					style={({ pressed }) => ({ flexShrink: 0, minWidth: 64, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
					{opening ? <ActivityIndicator color={colors.foreground} /> :
						<Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "600", borderRadius: 8, overflow: "hidden", paddingHorizontal: 10, paddingVertical: 7, color: colors.accentForeground, backgroundColor: colors.accent }}>{t("browserShort")}</Text>}
				</Pressable>}
			{busy ? <View style={{ width: 44, alignItems: "center" }}><ActivityIndicator size="small" color={colors.foregroundMuted} /></View> : tool("RotateCw", t("reload"), () => void load(address))}
		</View>
		{opening && <Text accessibilityLiveRegion="polite" style={{ padding: 10, color: colors.foreground, backgroundColor: colors.surface2 }}>{t("preparing")}</Text>}
		{(prompt || !!notice) && <View style={{ padding: 12, backgroundColor: colors.surface2 }}>
			<Text style={{ color: colors.foreground }}>{notice || t("confirm")}</Text>
			<View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
				<Pressable accessibilityRole="button" onPress={() => { setPrompt(false); setNotice(""); }} style={{ padding: 14 }}><Text style={{ color: colors.foreground }}>{prompt ? t("cancel") : t("close")}</Text></Pressable>
				{prompt && <Pressable accessibilityRole="button" onPress={() => void openBrowser()} style={{ padding: 14 }}><Text style={{ color: colors.accent }}>{t("browser")}</Text></Pressable>}
			</View>
		</View>}
		{listing && <ScrollView style={{ maxHeight: 180, flexGrow: 0, borderBottomWidth: 1, borderBottomColor: colors.border }} contentContainerStyle={{ padding: 12, gap: 8 }}>
			{errors.map(text => <Text key={text} selectable style={{ color: colors.foreground, fontSize: 13, lineHeight: 18 }}>{text}</Text>)}
		</ScrollView>}
		{content}
	</View>;
}
