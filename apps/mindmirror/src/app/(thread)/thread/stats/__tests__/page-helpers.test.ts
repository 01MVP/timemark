import assert from "node:assert/strict";
import test from "node:test";

import {
	buildCategoryBreakdown,
	buildTimelineBars,
	formatDurationLabel,
	getTimelineBarWidthClass,
	shouldRenderDailySummary,
} from "../page-helpers.ts";

test("formatDurationLabel keeps minute precision for small values", () => {
	assert.equal(formatDurationLabel(30), "30m");
	assert.equal(formatDurationLabel(45), "45m");
	assert.equal(formatDurationLabel(90), "1.5h");
});

test("buildTimelineBars fills missing days inside selected range", () => {
	const bars = buildTimelineBars({
		range: "week",
		startDate: new Date(2026, 1, 16),
		endDate: new Date(2026, 1, 18),
		dailyStats: {
			"2026-02-16": { 工作: 120 },
			"2026-02-18": { 学习: 90 },
		},
		totalMinutes: 210,
	});

	assert.deepEqual(
		bars.map((bar) => ({ key: bar.key, minutes: bar.minutes })),
		[
			{ key: "2026-02-16", minutes: 120 },
			{ key: "2026-02-17", minutes: 0 },
			{ key: "2026-02-18", minutes: 90 },
		],
	);
});

test("buildCategoryBreakdown groups long tail into 其他", () => {
	const segments = buildCategoryBreakdown(
		[
			{ category: "工作", minutes: 300, count: 3 },
			{ category: "学习", minutes: 180, count: 2 },
			{ category: "运动", minutes: 90, count: 1 },
			{ category: "娱乐", minutes: 60, count: 1 },
			{ category: "社交", minutes: 30, count: 1 },
			{ category: "家务", minutes: 20, count: 1 },
		],
		680,
		4,
	);

	assert.deepEqual(
		segments.map((segment) => segment.category),
		["工作", "学习", "运动", "娱乐", "其他"],
	);
	assert.equal(segments.find((segment) => segment.category === "其他")?.minutes, 50);
});

test("shouldRenderDailySummary returns true for day range and single-point data", () => {
	assert.equal(shouldRenderDailySummary("day", 1), true);
	assert.equal(shouldRenderDailySummary("week", 1), true);
	assert.equal(shouldRenderDailySummary("week", 3), false);
});

test("getTimelineBarWidthClass adapts for compact and sparse timelines", () => {
	assert.equal(getTimelineBarWidthClass(1), "w-12");
	assert.equal(getTimelineBarWidthClass(7), "w-3.5");
	assert.equal(getTimelineBarWidthClass(10), "w-2.5");
	assert.equal(getTimelineBarWidthClass(20), "w-2");
	assert.equal(getTimelineBarWidthClass(40), "w-1.5");
});
