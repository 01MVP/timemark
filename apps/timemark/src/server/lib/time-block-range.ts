interface TimeBlockRangeInput {
	startTime: Date;
	endTime: Date | null;
	duration: number | null;
}

export function resolveBlockEndTime(block: TimeBlockRangeInput): Date | null {
	if (block.endTime) {
		return block.endTime;
	}

	if (block.duration && block.duration > 0) {
		return new Date(block.startTime.getTime() + block.duration * 60000);
	}

	return null;
}

export function clipBlockToRange(
	block: TimeBlockRangeInput,
	rangeStartUtc: Date,
	rangeEndUtc: Date,
): { startTime: Date; endTime: Date; duration: number } | null {
	const resolvedEnd = resolveBlockEndTime(block);
	if (!resolvedEnd) {
		return null;
	}

	const clippedStart = block.startTime < rangeStartUtc ? rangeStartUtc : block.startTime;
	const clippedEnd = resolvedEnd > rangeEndUtc ? rangeEndUtc : resolvedEnd;

	if (clippedEnd <= clippedStart) {
		return null;
	}

	return {
		startTime: clippedStart,
		endTime: clippedEnd,
		duration: Math.floor((clippedEnd.getTime() - clippedStart.getTime()) / (1000 * 60)),
	};
}
