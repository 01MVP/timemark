"use client";

import { useDailyReport } from "@/hooks/use-daily-report";
import { useStatistics } from "@/hooks/use-statistics";
import { useSession } from "@/lib/auth-client";
import { buildCategoryBreakdown, buildTimelineBars, type RangeValue } from "./page-helpers";
import { AiDailyReportCard } from "./ai-daily-report-card";
import { CategoryBreakdownCard } from "./category-breakdown-card";
import { CategorySummaryGrid } from "./category-summary-grid";
import { FocusDurationCard } from "./focus-duration-card";
import { LifeWheelCard } from "./life-wheel-card";
import { StatsDateHeader } from "./stats-date-header";
import { LIFE_WHEEL_DIMENSIONS } from "./stats-config";
import { TopActivitiesCard } from "./top-activities-card";
import {
	addDays,
	addMonths,
	addWeeks,
	addYears,
	endOfMonth,
	endOfWeek,
	endOfYear,
	format,
	isSameDay,
	isSameMonth,
	isSameWeek,
	isSameYear,
	startOfDay,
	startOfMonth,
	startOfWeek,
	startOfYear,
} from "date-fns";
import { zhCN } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";

function getTodayDate() {
	return startOfDay(new Date());
}

function getDateRange(range: RangeValue, cursorDate: Date): { startDate: Date; endDate: Date } {
	const today = getTodayDate();
	const normalizedDate = startOfDay(cursorDate);

	switch (range) {
		case "day":
			return { startDate: normalizedDate, endDate: normalizedDate };
		case "week": {
			const startDate = startOfWeek(normalizedDate, { weekStartsOn: 1 });
			const rawEndDate = endOfWeek(normalizedDate, { weekStartsOn: 1 });
			return {
				startDate,
				endDate: rawEndDate > today ? today : rawEndDate,
			};
		}
		case "month": {
			const startDate = startOfMonth(normalizedDate);
			const rawEndDate = endOfMonth(normalizedDate);
			return {
				startDate,
				endDate: rawEndDate > today ? today : rawEndDate,
			};
		}
		case "year": {
			const startDate = startOfYear(normalizedDate);
			const rawEndDate = endOfYear(normalizedDate);
			return {
				startDate,
				endDate: rawEndDate > today ? today : rawEndDate,
			};
		}
		default:
			return { startDate: normalizedDate, endDate: normalizedDate };
	}
}

function shiftDateByRange(date: Date, range: RangeValue, offset: number): Date {
	switch (range) {
		case "day":
			return addDays(date, offset);
		case "week":
			return addWeeks(date, offset);
		case "month":
			return addMonths(date, offset);
		case "year":
			return addYears(date, offset);
		default:
			return date;
	}
}

function isCurrentRange(range: RangeValue, cursorDate: Date): boolean {
	const today = getTodayDate();
	const normalizedDate = startOfDay(cursorDate);

	switch (range) {
		case "day":
			return isSameDay(normalizedDate, today);
		case "week":
			return isSameWeek(normalizedDate, today, { weekStartsOn: 1 });
		case "month":
			return isSameMonth(normalizedDate, today);
		case "year":
			return isSameYear(normalizedDate, today);
		default:
			return false;
	}
}

function formatRangeTitle(range: RangeValue, startDate: Date, endDate: Date): string {
	if (range === "day") {
		return format(startDate, "yyyy年M月d日 EEEE", { locale: zhCN });
	}

	const endDateFormat = isSameYear(startDate, endDate) ? "M月d日" : "yyyy年M月d日";

	return `${format(startDate, "yyyy年M月d日", { locale: zhCN })} - ${format(endDate, endDateFormat, { locale: zhCN })}`;
}

function formatPickerLabel(
	range: RangeValue,
	cursorDate: Date,
	startDate: Date,
	endDate: Date,
): string {
	switch (range) {
		case "day":
			return format(cursorDate, "yyyy-MM-dd");
		case "week":
			return `${format(startDate, "yyyy-MM-dd")} ~ ${format(endDate, "yyyy-MM-dd")}`;
		case "month":
			return format(cursorDate, "yyyy-MM");
		case "year":
			return format(cursorDate, "yyyy");
		default:
			return format(cursorDate, "yyyy-MM-dd");
	}
}

function formatHourMinute(totalMinutes: number): string {
	const safeMinutes = Math.max(0, Math.floor(totalMinutes));
	const hours = Math.floor(safeMinutes / 60);
	const minutes = safeMinutes % 60;
	return `${hours}小时${minutes}分钟`;
}

export default function ThreadStatsPage() {
	const { data: session } = useSession();
	const userId = session?.user?.id;
	const [range, setRange] = useState<RangeValue>("week");
	const [cursorDate, setCursorDate] = useState(() => getTodayDate());
	const { startDate, endDate } = useMemo(
		() => getDateRange(range, cursorDate),
		[range, cursorDate],
	);
	const { statistics, isLoading, error } = useStatistics(startDate, endDate);
	const { report, loading: reportLoading, generateReport } = useDailyReport(userId);

	const previousRange = useMemo(
		() => getDateRange(range, shiftDateByRange(cursorDate, range, -1)),
		[cursorDate, range],
	);
	const { statistics: previousStatistics, isLoading: previousLoading } = useStatistics(
		previousRange.startDate,
		previousRange.endDate,
	);

	const isCurrentPeriod = useMemo(() => isCurrentRange(range, cursorDate), [range, cursorDate]);
	const periodTitle = useMemo(
		() => formatRangeTitle(range, startDate, endDate),
		[range, startDate, endDate],
	);
	const pickerLabel = useMemo(
		() => formatPickerLabel(range, cursorDate, startDate, endDate),
		[range, cursorDate, startDate, endDate],
	);

	const handleShiftPeriod = (direction: -1 | 1) => {
		setCursorDate((previousDate) => {
			const shiftedDate = shiftDateByRange(previousDate, range, direction);
			const today = getTodayDate();
			return shiftedDate > today ? today : shiftedDate;
		});
	};

	if (isLoading || !userId) {
		return (
			<div className="flex min-h-[45vh] items-center justify-center">
				<Loader2 className="h-8 w-8 animate-spin text-[var(--thread-muted)]" />
			</div>
		);
	}

	if (error || !statistics) {
		return (
			<div className="rounded-[12px] border border-black/5 bg-white p-8 text-center shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
				<p className="text-red-600">加载统计失败：{error || "暂无数据"}</p>
			</div>
		);
	}

	const categoryEntries = Object.entries(statistics.categoryStats)
		.map(([category, data]) => ({
			category,
			minutes: data.minutes,
			count: data.count,
		}))
		.sort((a, b) => b.minutes - a.minutes);
	const safeTotalMinutes = Number.isFinite(statistics.totalMinutes) ? statistics.totalMinutes : 0;
	const totalHours = (safeTotalMinutes / 60).toFixed(1);
	const categoryBreakdown = buildCategoryBreakdown(categoryEntries, safeTotalMinutes, 4);
	const leadingCategory = categoryBreakdown[0] ?? null;

	const bars = buildTimelineBars({
		range,
		startDate,
		endDate,
		dailyStats: statistics.dailyStats,
		totalMinutes: safeTotalMinutes,
	});
	const maxMinutes = Math.max(1, ...bars.map((item) => item.minutes));

	const currentAvgDailyMinutes = safeTotalMinutes / Math.max(statistics.dateRange.days, 1);
	const previousAvgDailyMinutes = previousStatistics
		? previousStatistics.totalMinutes / Math.max(previousStatistics.dateRange.days, 1)
		: 0;
	const trendPercent =
		previousAvgDailyMinutes > 0
			? ((currentAvgDailyMinutes - previousAvgDailyMinutes) / previousAvgDailyMinutes) * 100
			: null;
	const trendText =
		previousLoading || !previousStatistics
			? "对比上周期加载中..."
			: trendPercent === null
				? "上周期暂无有效数据"
				: trendPercent >= 0
					? `较上周期 +${trendPercent.toFixed(1)}%`
					: `较上周期 ${trendPercent.toFixed(1)}%`;

	const lifeWheelData = LIFE_WHEEL_DIMENSIONS.map((item) => {
		const source = statistics.lifeWheelScores[item.key];
		const score = source?.score ?? 0;
		return {
			...item,
			actual: source?.actual ?? 0,
			ideal: source?.ideal ?? 0,
			score,
		};
	});

	return (
		<div className="mx-auto w-full max-w-[1120px]">
			<StatsDateHeader
				periodTitle={periodTitle}
				pickerLabel={pickerLabel}
				range={range}
				isCurrentPeriod={isCurrentPeriod}
				selectedDate={cursorDate}
				maxSelectableDate={getTodayDate()}
				onRangeChange={setRange}
				onShiftPeriod={handleShiftPeriod}
				onSelectDate={setCursorDate}
				onBackToCurrent={() => setCursorDate(getTodayDate())}
			/>

			<CategoryBreakdownCard
				breakdown={categoryBreakdown}
				leadingCategory={leadingCategory}
			/>

			<section className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
				<FocusDurationCard
					totalHours={totalHours}
					totalMinutes={safeTotalMinutes}
					totalMinutesLabel={formatHourMinute(safeTotalMinutes)}
					avgDailyHoursLabel={`${(currentAvgDailyMinutes / 60).toFixed(1)}h`}
					completeness={statistics.completeness}
					trendText={trendText}
					bars={bars}
					maxMinutes={maxMinutes}
					range={range}
				/>
			</section>

			<section className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
				<LifeWheelCard items={lifeWheelData} />
				<TopActivitiesCard
					activities={statistics.topActivities}
					totalMinutes={safeTotalMinutes}
				/>
			</section>

			<CategorySummaryGrid items={categoryEntries} totalMinutes={safeTotalMinutes} />

			<section className="mt-6">
				<AiDailyReportCard
					summary={report?.summary ?? null}
					isLoading={reportLoading}
					onGenerate={generateReport}
				/>
			</section>
		</div>
	);
}
