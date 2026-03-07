import assert from "node:assert/strict";
import test from "node:test";

import { evaluateSingleCase, estimateTotalRuntimeMs } from "../time-parse-eval-helpers.mjs";

test("evaluateSingleCase matches expected blocks by time and keywords", () => {
	const result = evaluateSingleCase({
		expectedBlocks: [
			{
				startTime: "2026-03-07T11:30:00",
				endTime: "2026-03-07T12:30:00",
				keywords: ["写", "文章"],
			},
		],
		predictedBlocks: [
			{
				startTime: "2026-03-07T11:32:00",
				endTime: "2026-03-07T12:29:00",
				activity: "写了一篇文章",
			},
		],
		toleranceMinutes: 5,
	});

	assert.equal(result.matchedExpectedCount, 1);
	assert.equal(result.precision, 1);
	assert.equal(result.recall, 1);
	assert.equal(result.casePassed, true);
});

test("evaluateSingleCase fails when prediction misses expected block", () => {
	const result = evaluateSingleCase({
		expectedBlocks: [
			{
				startTime: "2026-03-07T00:00:00",
				endTime: "2026-03-07T11:30:00",
				keywords: ["睡"],
			},
		],
		predictedBlocks: [],
		toleranceMinutes: 5,
	});

	assert.equal(result.matchedExpectedCount, 0);
	assert.equal(result.recall, 0);
	assert.equal(result.casePassed, false);
});

test("estimateTotalRuntimeMs scales by case count", () => {
	assert.equal(estimateTotalRuntimeMs(20, 3200), 64000);
	assert.equal(estimateTotalRuntimeMs(0, 3200), 0);
});
