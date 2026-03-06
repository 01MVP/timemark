const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parseLocalDate(date: string): Date | null {
	if (!DATE_ONLY_REGEX.test(date)) {
		return null;
	}

	const [year, month, day] = date.split("-").map(Number);
	const parsed = new Date(year, month - 1, day);
	if (Number.isNaN(parsed.getTime())) {
		return null;
	}

	// Reject invalid dates like 2026-02-31 that roll over to next month.
	if (
		parsed.getFullYear() !== year ||
		parsed.getMonth() !== month - 1 ||
		parsed.getDate() !== day
	) {
		return null;
	}

	return parsed;
}

export function toLocalDateKey(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

export function parseTimezoneOffset(rawOffset: string | undefined): number {
	if (!rawOffset) {
		return 0;
	}

	const parsed = Number.parseInt(rawOffset, 10);
	return Number.isNaN(parsed) ? 0 : parsed;
}

export function getTodayInTimezone(timezoneOffset: number): Date {
	const now = new Date();
	const localNow = new Date(now.getTime() - timezoneOffset * 60000);
	const todayKey = localNow.toISOString().slice(0, 10);
	return parseLocalDate(todayKey) ?? new Date();
}

export function getLocalDayUtcRange(
	localDate: Date,
	timezoneOffset: number,
): { dayStartUtc: Date; dayEndUtc: Date } {
	const year = localDate.getFullYear();
	const month = localDate.getMonth();
	const day = localDate.getDate();

	const dayStartUtc = new Date(Date.UTC(year, month, day, 0, 0, 0, 0) + timezoneOffset * 60000);
	const dayEndUtc = new Date(Date.UTC(year, month, day + 1, 0, 0, 0, 0) + timezoneOffset * 60000);

	return { dayStartUtc, dayEndUtc };
}

export function toDateKeyInTimezone(date: Date, timezoneOffset: number): string {
	const localDate = new Date(date.getTime() - timezoneOffset * 60000);
	return localDate.toISOString().slice(0, 10);
}

export function splitUtcRangeByLocalDay(
	startUtc: Date,
	endUtc: Date,
	timezoneOffset: number,
): Array<{
	dateKey: string;
	startTime: Date;
	endTime: Date;
	minutes: number;
}> {
	if (endUtc <= startUtc) {
		return [];
	}

	const segments: Array<{
		dateKey: string;
		startTime: Date;
		endTime: Date;
		minutes: number;
	}> = [];

	let cursor = new Date(startUtc);

	while (cursor < endUtc) {
		const dateKey = toDateKeyInTimezone(cursor, timezoneOffset);
		const localDay = parseLocalDate(dateKey);
		if (!localDay) {
			break;
		}

		const { dayEndUtc } = getLocalDayUtcRange(localDay, timezoneOffset);
		const segmentEnd = dayEndUtc < endUtc ? dayEndUtc : endUtc;
		const minutes = Math.floor((segmentEnd.getTime() - cursor.getTime()) / (1000 * 60));

		if (minutes > 0) {
			segments.push({
				dateKey,
				startTime: new Date(cursor),
				endTime: segmentEnd,
				minutes,
			});
		}

		cursor = segmentEnd;
	}

	return segments;
}

export function buildOverlapRangeWhere(rangeStartUtc: Date, rangeEndUtc: Date) {
	return {
		OR: [
			{
				AND: [{ startTime: { lt: rangeEndUtc } }, { endTime: { gt: rangeStartUtc } }],
			},
			{
				AND: [
					{ endTime: null },
					{
						startTime: {
							gte: rangeStartUtc,
							lt: rangeEndUtc,
						},
					},
				],
			},
		],
	};
}

export function parseDateInput(date: string): Date | null {
	const localDate = parseLocalDate(date);
	if (localDate) {
		return localDate;
	}

	const parsed = new Date(date);
	return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function parseDateInputToLocalDate(date: string, timezoneOffset: number): Date | null {
	const localDate = parseLocalDate(date);
	if (localDate) {
		return localDate;
	}

	const parsed = parseDateInput(date);
	if (!parsed) {
		return null;
	}

	const dateKey = toDateKeyInTimezone(parsed, timezoneOffset);
	return parseLocalDate(dateKey);
}
