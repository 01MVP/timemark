import { cn } from "@/lib/utils";
import { Flame } from "lucide-react";

import {
	formatDurationLabel,
	getTimelineBarWidthClass,
	getTimelineTickLabel,
	shouldRenderDailySummary,
	type RangeValue,
	type TimelineBar,
} from "./page-helpers";
import { StatsCard } from "./stats-card";

interface FocusDurationCardProps {
	totalHours: string;
	totalMinutes: number;
	totalMinutesLabel: string;
	avgDailyHoursLabel: string;
	completeness: number;
	trendText: string;
	bars: TimelineBar[];
	maxMinutes: number;
	range: RangeValue;
}

export function FocusDurationCard({
	totalHours,
	totalMinutes,
	totalMinutesLabel,
	avgDailyHoursLabel,
	completeness,
	trendText,
	bars,
	maxMinutes,
	range,
}: FocusDurationCardProps) {
	const showDailySummary = shouldRenderDailySummary(range, bars.length);
	const barWidthClass = getTimelineBarWidthClass(bars.length);
	const dayCoveragePercent = Math.min(100, (totalMinutes / (24 * 60)) * 100);

	return (
		<StatsCard
			title="专注总时长"
			headerRight={
				<div className="w-full sm:w-auto sm:text-right">
					<div className="inline-flex w-fit items-center rounded bg-[var(--thread-accent)]/10 px-3 py-1 text-xs font-bold text-[var(--thread-accent)] sm:ml-auto">
						<Flame className="mr-1 inline h-3.5 w-3.5" />
						{completeness >= 80 ? "记录完整度极佳" : "继续保持节奏"}
					</div>
					<p className="mt-2 text-xs text-[var(--thread-muted)]">{trendText}</p>
				</div>
			}
			contentClassName="mt-5"
		>
			<p className="mono text-4xl font-bold tracking-tight text-[var(--thread-ink)] sm:text-5xl">
				{totalHours}
				<span className="ml-2 font-sans text-base font-normal text-[var(--thread-muted)]">
					小时
				</span>
			</p>
			<p className="mt-2 text-xs text-[var(--thread-muted)]">
				累计 {totalMinutesLabel} · 日均 {avgDailyHoursLabel}
			</p>

			{showDailySummary ? (
				<div className="mt-5 rounded-xl bg-[var(--thread-bg)] p-4">
					<div className="flex items-center justify-between gap-3">
						<p className="text-sm text-[var(--thread-muted)]">当天专注覆盖</p>
						<p className="mono text-sm font-bold text-[var(--thread-ink)]">
							{formatDurationLabel(totalMinutes)}
						</p>
					</div>
					<div className="mt-3 h-2 overflow-hidden rounded-full bg-black/10">
						<div
							className="h-full rounded-full bg-[var(--thread-accent)] transition-all"
							style={{
								width: `${totalMinutes > 0 ? Math.max(6, dayCoveragePercent) : 0}%`,
							}}
						/>
					</div>
					<p className="mt-2 text-xs text-[var(--thread-muted)]">
						占全天 {dayCoveragePercent.toFixed(1)}% · 建议保留固定时段持续专注
					</p>
				</div>
			) : (
				<div className="relative mt-5 flex h-[170px] items-end justify-between gap-2 pt-8 sm:h-[200px]">
					<div className="pointer-events-none absolute inset-x-0 top-1/4 border-t border-dashed border-black/8" />
					<div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-black/10" />
					<div className="pointer-events-none absolute inset-x-0 top-3/4 border-t border-dashed border-black/8" />
					{bars.map((item) => {
						const rawHeight = Math.round((item.minutes / maxMinutes) * 100);
						const height = item.minutes > 0 ? Math.max(12, rawHeight) : 4;
						const isActive = item.minutes === maxMinutes && item.minutes > 0;
						const showValueLabel = bars.length <= 8 || isActive;

						return (
							<div
								key={item.key}
								className="flex min-w-0 flex-1 flex-col items-center"
							>
								<p
									className={cn(
										"mono mb-2 text-[10px] font-bold",
										showValueLabel
											? "text-[var(--thread-muted)]"
											: "select-none text-transparent",
									)}
								>
									{formatDurationLabel(item.minutes)}
								</p>
								<div
									className={cn(
										"rounded-[4px] transition-all",
										barWidthClass,
										item.minutes > 0 ? "bg-black/20" : "bg-black/8",
										isActive && "bg-[var(--thread-accent)]",
									)}
									style={{ height: `${height}%` }}
								/>
								<p className="mono mt-2 text-[10px] text-[var(--thread-muted)]">
									{getTimelineTickLabel(item, range, bars.length)}
								</p>
							</div>
						);
					})}
				</div>
			)}
		</StatsCard>
	);
}
