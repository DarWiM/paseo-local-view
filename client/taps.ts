import { Linking, Platform } from "react-native";
import { loopback } from "../shared/links";

const MARK = Symbol.for("june-oh.local-view.taps");
type Open = (url: string) => void;
type Hooked = typeof Linking & { [MARK]?: Open[] };

/**
 * On a phone "localhost" is the phone itself, so the browser finds nothing there. Paseo and its
 * plugins open web links with React Native's one Linking object. Take only the local addresses.
 */
export function catchTaps(open: Open) {
	if (Platform.OS === "web") return () => {};
	const linking = Linking as Hooked;
	// One copy of this plugin runs per host, and a reload starts the new copy before the old one stops.
	// All copies share one list. The newest answers.
	let openers = linking[MARK];
	if (!openers) {
		const list: Open[] = openers = linking[MARK] = [];
		const original = linking.openURL;
		linking.openURL = url => {
			const last = list.at(-1);
			if (!last || !loopback(url)) return original.call(linking, url);
			last(url);
			return Promise.resolve(true);
		};
	}
	const list = openers;
	list.push(open);
	return () => { const at = list.lastIndexOf(open); if (at >= 0) list.splice(at, 1); };
}
