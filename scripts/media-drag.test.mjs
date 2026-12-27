import { test } from "node:test";
import assert from "node:assert/strict";
import { dragIntent, shouldDismiss } from "../client/media-drag.ts";

for (const [w, h] of [[390, 844], [844, 390]]) {
	test(`video ${w}x${h}: controls, horizontal seeks and small movements stay with the player`, () => {
		assert.equal(dragIntent(w / 2, h * .6, 0, 40, w, h, true), "ignore");
		assert.equal(dragIntent(w / 2, h * .3, 0, 40, w, h, true), "pull");
		const move = (x, y, dx, dy) => dragIntent(x, y, dx, dy, w, h);
		assert.equal(move(w - 30, 75, 0, 60), "ignore");
		assert.equal(move(24, 60, 0, 60), "ignore");
		assert.equal(move(w / 2, h - 40, 0, 40), "ignore");
		assert.equal(move(w / 2, h / 2, 90, 20), "ignore");
		assert.equal(move(w / 2, h / 2, 0, -40), "ignore");
		assert.equal(move(w / 2, h / 2, 3, 5), "wait");
	});
	test(`video ${w}x${h}: long pull or quick flick dismisses, short pull or reversal returns`, () => {
		assert.equal(dragIntent(w / 2, h / 2, 6, 32, w, h), "pull");
		assert.equal(shouldDismiss(h * .3, 0, h), true);
		assert.equal(shouldDismiss(50, .9, h), true);
		assert.equal(shouldDismiss(50, 0, h), false);
		assert.equal(shouldDismiss(20, 2, h), false);
		assert.equal(shouldDismiss(h * .3, -.5, h), false);
	});
}
