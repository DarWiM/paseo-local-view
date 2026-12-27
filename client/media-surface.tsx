import { Icon } from "@getpaseo/plugin/client/ui";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Modal, type GestureResponderEvent, Platform, Pressable, SafeAreaView, StatusBar, Text, View } from "react-native";
import { dragIntent, shouldDismiss } from "./media-drag";
import { AUDIO } from "../shared/links";
import { useLabels } from "./i18n";

type Props = {
	children: ReactNode;
	showBar: boolean;
	title: string;
	full: boolean;
	overlay: boolean;
	shade: number;
	close: () => void;
	toggle?: () => void;
};

// Keep the same native modal and WebView for the entire viewing session.
// In particular, changing axes must never move children to a different parent.
export function MediaSurface({ children, showBar, title, full, overlay, shade, close, toggle }: Props) {
	const t = useLabels();
	const [size, setSize] = useState({ width: 0, height: 0 });
	const wide = size.width > size.height;
	const [drop] = useState(() => new Animated.Value(0));
	const dismiss = useRef(close);
	dismiss.current = close;
	const soundOnly = AUDIO.test(title);
	const pan = useMemo(() => {
		let mode: "wait" | "pull" | "ignore" = "ignore";
		let x = 0, y = 0, last = 0, distance = 0, speed = 0;
		const cancel = () => {
			if (mode === "pull") Animated.spring(drop, {
				toValue: 0, stiffness: 540, damping: 46, overshootClamping: true, useNativeDriver: true,
			}).start();
			mode = "ignore";
		};
		return {
			onTouchStart: ({ nativeEvent: e }: GestureResponderEvent) => {
				if (e.touches.length !== 1) return cancel();
				x = e.pageX; y = e.pageY; last = Date.now(); distance = speed = 0;
				mode = "wait";
			},
			onTouchMove: ({ nativeEvent: e }: GestureResponderEvent) => {
				if (mode === "ignore") return;
				if (e.touches.length !== 1) return cancel();
				const dy = e.pageY - y;
				if (mode === "wait") mode = dragIntent(x, y, e.pageX - x, dy, size.width, size.height, soundOnly);
				if (mode !== "pull") return;
				const now = Date.now(), dt = now - last;
				if (dt >= 8) {
					speed = (dy - distance) / dt;
					last = now; distance = dy;
				}
				drop.setValue(Math.max(0, dy));
			},
			onTouchEnd: ({ nativeEvent: e }: GestureResponderEvent) => {
				if (mode === "pull" && shouldDismiss(e.pageY - y, Date.now() - last < 90 ? speed : 0, size.height)) {
					mode = "ignore";
					dismiss.current();
				} else cancel();
			},
			onTouchCancel: cancel,
		};
	}, [drop, size, soundOnly]);
	const dim = useMemo(() => drop.interpolate({
		inputRange: [0, Math.max(1, size.height * .5)], outputRange: [full ? 1 : .65, 0], extrapolate: "clamp",
	}), [drop, size.height, full]);
	const rail = full && wide;
	const android = Platform.OS === "android";
	const button = (name: string, label: string, onPress: () => void) => (
		<Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
			style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? .55 : 1 })}>
			<Icon name={name} size={21} color="#fff" />
		</Pressable>
	);
	return <Modal visible transparent={overlay} presentationStyle={overlay ? "overFullScreen" : "fullScreen"}
		animationType="none" supportedOrientations={["portrait", "landscape", "landscape-left", "landscape-right"]}
		onRequestClose={close}>
		<SafeAreaView onLayout={e => {
			const { width, height } = e.nativeEvent.layout;
			if (width && height && (width !== size.width || height !== size.height)) {
				drop.setValue(0);
				setSize({ width, height });
			}
		}} style={{ flex: 1, backgroundColor: overlay && showBar ? "transparent" : overlay ? `rgba(5,5,6,${full ? shade : shade * .65})` : "#050506" }}>
			{overlay && showBar && <Animated.View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: "#050506", opacity: dim }} />}
			<Animated.View {...(showBar ? pan : {})} style={{ flex: 1, transform: [{ translateY: drop }], flexDirection: rail ? "row" : "column",
				marginTop: !full && !wide ? "22%" : android ? StatusBar.currentHeight ?? 32 : 0,
				marginBottom: android ? 24 : 0, backgroundColor: showBar ? "#000" : "transparent" }}>
				{showBar && <View style={{ flexDirection: rail ? "column" : "row", flexShrink: 0,
					alignItems: "center", justifyContent: "space-between", backgroundColor: full ? "#000" : "#151519" }}>
					{button("X", t("close"), close)}
					{!full && <Text numberOfLines={1} style={{ flex: 1, textAlign: "center", fontWeight: "600", color: "#fff" }}>{title}</Text>}
					{toggle && button(full ? "Minimize" : "Maximize", t(full ? "shrink" : "full"), toggle)}
				</View>}
				{children}
			</Animated.View>
		</SafeAreaView>
	</Modal>;
}
