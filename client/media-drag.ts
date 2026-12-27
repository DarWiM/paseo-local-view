// Screen coordinates, in points and points/ms. Never take a horizontal seek
// or a drag that started on the player's volume or timeline controls.
export function dragIntent(x: number, y: number, dx: number, dy: number, width: number, height: number, audio = false) {
	if (height <= 0 || width <= 0 || y >= height - 92) return "ignore";
	// Audio controls are centered below the filename, away from the bottom edge.
	if (audio && y >= height * .46 && y <= height * .72) return "ignore";
	if (y < (width > height ? 98 : 155) && (x < 92 || x > width - 92)) return "ignore";
	if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return "wait";
	return dy > Math.abs(dx) * 1.15 ? "pull" : "ignore";
}

export function shouldDismiss(distance: number, speed: number, height: number) {
	return (distance >= Math.min(205, height * .24) && speed > -.26) || (distance > 26 && speed > .58);
}
