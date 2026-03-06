import { addDays, addMonths, startOfDay, startOfMonth } from "date-fns";

export type RangeValue = "day" | "week" | "month" | "year";

export interface DailyStats {
	[date: string]: {
		[category: string]: number;
	};
}

export interface TimelineBar {
	key: string;
	date: Date;
	minutes: number;
}

export interface CategoryEntry {
	category: string;
	minutes: number;
	count: number;
}

export interface CategoryBreakdownItem extends CategoryEntry {
	ratio: number;
}

function formatDateKey(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function formatMonthKey(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	return `${year}-${month}`;
}

function sumCategoryMinutes(categories?: Record<string, number>): number {
	if (!categories) {
		return 0;
	}

	return Object.values(categories).reduce((sum, value) => {
		return sum + (Number.isFinite(value) ? value : 0);
	}, 0);
}

export function formatDurationLabel(minutes: number): string {
	const safeMinutes = Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
	if (safeMinutes <= 0) {
		return "-";
	}
	if (safeMinutes < 60) {
		return `${Math.round(safeMinutes)}m`;
	}
	const hours = safeMinutes / 60;
	if (Number.isInteger(hours)) {
		return `${hours}h`;
	}
	return `${hours.toFixed(1)}h`;
}

function buildDailyTimelineBars(
	startDate: Date,
	endDate: Date,
	dailyStats: DailyStats,
): TimelineBar[] {
	const bars: TimelineBar[] = [];
	let cursor = startOfDay(startDate);
	const end = startOfDay(endDate);

	while (cursor <= end) {
		const key = formatDateKey(cursor);
		bars.push({
			key,
			date: cursor,
			minutes: sumCategoryMinutes(dailyStats[key]),
		});
		cursor = addDays(cursor, 1);
	}

	return bars;
}

function buildMonthlyTimelineBars(
	startDate: Date,
	endDate: Date,
	dailyStats: DailyStats,
): TimelineBar[] {
	const bars: TimelineBar[] = [];
	let cursor = startOfMonth(startDate);
	const end = startOfMonth(endDate);

	while (cursor <= end) {
		const key = formatMonthKey(cursor);
		let minutes = 0;
		for (const [dateKey, categories] of Object.entries(dailyStats)) {
			if (dateKey.startsWith(`${key}-`)) {
				minutes += sumCategoryMinutes(categories);
			}
		}
		bars.push({
			key,
			date: cursor,
			minutes,
		});
		cursor = addMonths(cursor, 1);
	}

	return bars;
}

export function buildTimelineBars({
	range,
	startDate,
	endDate,
	dailyStats,
	totalMinutes,
}: {
	range: RangeValue;
	startDate: Date;
	endDate: Date;
	dailyStats: DailyStats;
	totalMinutes: number;
}): TimelineBar[] {
	const bars =
		range === "year"
			? buildMonthlyTimelineBars(startDate, endDate, dailyStats)
			: buildDailyTimelineBars(startDate, endDate, dailyStats);

	if (bars.length === 0) {
		return [];
	}

	const allEmpty = bars.every((bar) => bar.minutes <= 0);
	if (allEmpty && totalMinutes > 0) {
		const fallbackDate = range === "year" ? startOfMonth(endDate) : startOfDay(endDate);
		const fallbackKey =
			range === "year" ? formatMonthKey(fallbackDate) : formatDateKey(fallbackDate);
		return bars.map((bar) => {
			if (bar.key !== fallbackKey) {
				return bar;
			}
			return {
				...bar,
				minutes: totalMinutes,
			};
		});
	}

	return bars;
}

export function buildCategoryBreakdown(
	entries: CategoryEntry[],
	totalMinutes: number,
	maxVisibleCategories = 5,
): CategoryBreakdownItem[] {
	const safeTotal = Math.max(0, totalMinutes);
	const sorted = [...entries]
		.filter((entry) => entry.minutes > 0)
		.sort((a, b) => b.minutes - a.minutes);
	const visible = sorted.slice(0, maxVisibleCategories);
	const hiddenMinutes = sorted
		.slice(maxVisibleCategories)
		.reduce((sum, entry) => sum + entry.minutes, 0);

	const breakdown: CategoryBreakdownItem[] = visible.map((entry) => ({
		...entry,
		ratio: safeTotal > 0 ? (entry.minutes / safeTotal) * 100 : 0,
	}));

	if (hiddenMinutes > 0) {
		const hiddenCount = sorted
			.slice(maxVisibleCategories)
			.reduce((sum, entry) => sum + entry.count, 0);
		const existingOtherIndex = breakdown.findIndex((entry) => entry.category === "其他");

		if (existingOtherIndex >= 0) {
			const existingOther = breakdown[existingOtherIndex];
			const mergedMinutes = existingOther.minutes + hiddenMinutes;
			breakdown[existingOtherIndex] = {
				...existingOther,
				minutes: mergedMinutes,
				count: existingOther.count + hiddenCount,
				ratio: safeTotal > 0 ? (mergedMinutes / safeTotal) * 100 : 0,
			};
		} else {
			breakdown.push({
				category: "其他",
				minutes: hiddenMinutes,
				count: hiddenCount,
				ratio: safeTotal > 0 ? (hiddenMinutes / safeTotal) * 100 : 0,
			});
		}
	}

	return breakdown;
}

export function getRadarPoint(
	index: number,
	total: number,
	ratio: number,
	center: number,
	radius: number,
) {
	const angle = -Math.PI / 2 + (index / total) * Math.PI * 2;
	const length = radius * ratio;
	return {
		x: center + length * Math.cos(angle),
		y: center + length * Math.sin(angle),
	};
}

export function getRadarLabelPoint(
	index: number,
	total: number,
	center: number,
	radius: number,
	padding = 18,
) {
	return getRadarPoint(index, total, 1, center, radius + padding);
}

export function getTimelineTickLabel(
	bar: TimelineBar,
	range: RangeValue,
	totalBars: number,
): string {
	if (range === "year") {
		return `${bar.date.getMonth() + 1}月`;
	}

	const day = String(bar.date.getDate()).padStart(2, "0");
	if (range === "day") {
		return "当天";
	}
	if (range === "week") {
		return day;
	}
	if (range === "month" && totalBars > 15) {
		return `${bar.date.getMonth() + 1}/${day}`;
	}

	return day;
}

export function shouldRenderDailySummary(range: RangeValue, totalBars: number): boolean {
	return range === "day" || totalBars <= 1;
}

export function getTimelineBarWidthClass(totalBars: number): string {
	if (totalBars <= 1) {
		return "w-12";
	}
	if (totalBars <= 8) {
		return "w-3.5";
	}
	if (totalBars > 30) {
		return "w-1.5";
	}
	if (totalBars > 14) {
		return "w-2";
	}
	return "w-2.5";
}

export function getLifeWheelLevel(score: number): string {
	if (score >= 8) {
		return "平衡优秀";
	}
	if (score >= 6) {
		return "较为平衡";
	}
	if (score >= 4) {
		return "需要关注";
	}
	return "建议优先调整";
}
