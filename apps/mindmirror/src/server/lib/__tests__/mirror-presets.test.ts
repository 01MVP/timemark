import assert from "node:assert/strict";
import test from "node:test";

import {
	DEFAULT_MIRROR_PRESET_ID,
	MIRROR_PRESETS,
	normalizeMirrorProfile,
} from "../mirror-presets.ts";

test("normalizeMirrorProfile falls back to default preset", () => {
	const result = normalizeMirrorProfile({});
	const fallbackPreset = MIRROR_PRESETS[0];

	assert.equal(result.selectedPreset, DEFAULT_MIRROR_PRESET_ID);
	assert.deepEqual(result.principles, fallbackPreset.principles);
	assert.deepEqual(result.goals, fallbackPreset.goals);
});

test("normalizeMirrorProfile keeps custom principles and goals", () => {
	const result = normalizeMirrorProfile({
		selectedPreset: "naval-lite",
		principles: ["  先做重要的事  ", "先做重要的事", "长期主义"],
		goals: ["每天复盘", "每天复盘", "保持运动"],
	});

	assert.equal(result.selectedPreset, "naval-lite");
	assert.deepEqual(result.principles, ["先做重要的事", "长期主义"]);
	assert.deepEqual(result.goals, ["每天复盘", "保持运动"]);
});

test("normalizeMirrorProfile handles unknown preset safely", () => {
	const result = normalizeMirrorProfile({
		selectedPreset: "not-exist",
	});

	assert.equal(result.selectedPreset, DEFAULT_MIRROR_PRESET_ID);
});
