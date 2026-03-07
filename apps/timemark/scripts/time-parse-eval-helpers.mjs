const LOCAL_DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/;

function parseLocalDateTime(value) {
	if (typeof value !== "string") {
		return null;
	}

	const match = value.match(LOCAL_DATETIME_PATTERN);
	if (!match) {
		return null;
	}

	const year = Number.parseInt(match[1], 10);
	const month = Number.parseInt(match[2], 10);
	const day = Number.parseInt(match[3], 10);
	const hour = Number.parseInt(match[4], 10);
	const minute = Number.parseInt(match[5], 10);
	const second = Number.parseInt(match[6], 10);

	const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
	if (Number.isNaN(date.getTime())) {
		return null;
	}

	return date;
}

function normalizeText(value) {
	if (typeof value !== "string") {
		return "";
	}

	return value.toLowerCase().replace(/\s+/g, "").trim();
}

function isKeywordMatch(expectedKeywords, predictedBlock) {
	if (!Array.isArray(expectedKeywords) || expectedKeywords.length === 0) {
		return true;
	}

	const text = normalizeText(
		[predictedBlock.activity, predictedBlock.title, predictedBlock.sourceText]
			.filter((part) => typeof part === "string")
			.join(" "),
	);

	return expectedKeywords.every((keyword) => text.includes(normalizeText(keyword)));
}

function calculateTimeDiffMinutes(expectedBlock, predictedBlock) {
	const expectedStart = parseLocalDateTime(expectedBlock.startTime);
	const expectedEnd = parseLocalDateTime(expectedBlock.endTime);
	const predictedStart = parseLocalDateTime(predictedBlock.startTime);
	const predictedEnd = parseLocalDateTime(predictedBlock.endTime);

	if (!expectedStart || !expectedEnd || !predictedStart || !predictedEnd) {
		return Number.POSITIVE_INFINITY;
	}

	const startDiff = Math.abs(expectedStart.getTime() - predictedStart.getTime()) / 60000;
	const endDiff = Math.abs(expectedEnd.getTime() - predictedEnd.getTime()) / 60000;

	return startDiff + endDiff;
}

function canMatchBlock(expectedBlock, predictedBlock, toleranceMinutes) {
	const expectedStart = parseLocalDateTime(expectedBlock.startTime);
	const expectedEnd = parseLocalDateTime(expectedBlock.endTime);
	const predictedStart = parseLocalDateTime(predictedBlock.startTime);
	const predictedEnd = parseLocalDateTime(predictedBlock.endTime);
	if (!expectedStart || !expectedEnd || !predictedStart || !predictedEnd) {
		return false;
	}

	const startDiff = Math.abs(expectedStart.getTime() - predictedStart.getTime()) / 60000;
	const endDiff = Math.abs(expectedEnd.getTime() - predictedEnd.getTime()) / 60000;
	if (startDiff > toleranceMinutes || endDiff > toleranceMinutes) {
		return false;
	}

	if (expectedBlock.category && predictedBlock.category !== expectedBlock.category) {
		return false;
	}

	return isKeywordMatch(expectedBlock.keywords, predictedBlock);
}

export function evaluateSingleCase({ expectedBlocks, predictedBlocks, toleranceMinutes }) {
	const tolerance = Number.isFinite(toleranceMinutes) ? toleranceMinutes : 15;
	const unmatchedPredicted = new Set(predictedBlocks.map((_, index) => index));
	let matchedExpectedCount = 0;

	for (const expectedBlock of expectedBlocks) {
		let bestIndex = -1;
		let bestDiff = Number.POSITIVE_INFINITY;

		for (const predictedIndex of unmatchedPredicted) {
			const predictedBlock = predictedBlocks[predictedIndex];
			if (!canMatchBlock(expectedBlock, predictedBlock, tolerance)) {
				continue;
			}

			const timeDiff = calculateTimeDiffMinutes(expectedBlock, predictedBlock);
			if (timeDiff < bestDiff) {
				bestDiff = timeDiff;
				bestIndex = predictedIndex;
			}
		}

		if (bestIndex >= 0) {
			unmatchedPredicted.delete(bestIndex);
			matchedExpectedCount += 1;
		}
	}

	const falsePositiveCount = unmatchedPredicted.size;
	const expectedCount = expectedBlocks.length;
	const predictedCount = predictedBlocks.length;
	const precision = predictedCount === 0 ? 0 : matchedExpectedCount / predictedCount;
	const recall = expectedCount === 0 ? 1 : matchedExpectedCount / expectedCount;
	const casePassed =
		expectedCount === 0 ? predictedCount === 0 : matchedExpectedCount === expectedCount;

	return {
		expectedCount,
		predictedCount,
		matchedExpectedCount,
		falsePositiveCount,
		precision,
		recall,
		casePassed,
	};
}

export function estimateTotalRuntimeMs(caseCount, averageLatencyMs) {
	if (!Number.isFinite(caseCount) || !Number.isFinite(averageLatencyMs)) {
		return 0;
	}

	if (caseCount <= 0 || averageLatencyMs <= 0) {
		return 0;
	}

	return Math.round(caseCount * averageLatencyMs);
}
