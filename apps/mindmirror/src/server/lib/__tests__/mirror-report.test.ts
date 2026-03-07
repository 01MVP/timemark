import assert from "node:assert/strict";
import test from "node:test";

import { buildTimeDistribution } from "../mirror-report-utils.ts";

test("buildTimeDistribution aggregates categories and percentages", () => {
	const result = buildTimeDistribution([
		{
			startTime: new Date("2026-03-06T01:00:00.000Z"),
			endTime: new Date("2026-03-06T02:00:00.000Z"),
			duration: 60,
			activity: "深度工作",
			category: "工作",
			isGap: false,
		},
		{
			startTime: new Date("2026-03-06T02:00:00.000Z"),
			endTime: new Date("2026-03-06T02:30:00.000Z"),
			duration: 30,
			activity: "散步",
			category: "运动",
			isGap: false,
		},
		{
			startTime: new Date("2026-03-06T03:00:00.000Z"),
			endTime: new Date("2026-03-06T03:20:00.000Z"),
			duration: 20,
			activity: "空档",
			category: null,
			isGap: true,
		},
	]);

	assert.equal(result.totalMinutes, 110);
	assert.deepEqual(
		result.items.map((item) => item.category),
		["工作", "运动", "空白"],
	);
	assert.equal(result.items[0].percentage, 54.5);
});

test("buildTimeDistribution groups long tail into 其他", () => {
	const categories = ["工作", "学习", "运动", "休息", "社交", "通勤", "阅读", "娱乐"];
	const blocks = categories.map((category, index) => ({
		startTime: new Date(`2026-03-06T0${index}:00:00.000Z`),
		endTime: new Date(`2026-03-06T0${index}:30:00.000Z`),
		duration: 30,
		activity: `${category}活动`,
		category,
		isGap: false,
	}));

	const result = buildTimeDistribution(blocks);

	assert.equal(result.items.length, 7);
	assert.equal(result.items[result.items.length - 1].category, "其他");
	assert.equal(result.items[result.items.length - 1].minutes, 60);
});
