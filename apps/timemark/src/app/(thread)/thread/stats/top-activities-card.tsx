import { CATEGORY_COLORS } from "./stats-config";
import { StatsCard } from "./stats-card";

interface TopActivityItem {
	activity: string;
	minutes: number;
	category: string;
}

interface TopActivitiesCardProps {
	activities: TopActivityItem[];
	totalMinutes: number;
}

export function TopActivitiesCard({ activities, totalMinutes }: TopActivitiesCardProps) {
	return (
		<StatsCard title="高频活动">
			<div className="space-y-3">
				{activities.slice(0, 6).map((item) => (
					<div
						key={item.activity}
						className="overflow-hidden rounded-lg bg-[var(--thread-bg)] px-3 py-2"
					>
						<div className="flex min-w-0 items-center justify-between gap-3">
							<p className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--thread-ink)]">
								{item.activity}
							</p>
							<p className="mono shrink-0 text-xs font-bold text-[var(--thread-muted)]">
								{(item.minutes / 60).toFixed(1)}h
							</p>
						</div>
						<div className="mt-2 h-1 overflow-hidden rounded-full bg-black/8">
							<div
								className="h-full rounded-full"
								style={{
									width: `${Math.min(
										100,
										(item.minutes / Math.max(1, totalMinutes)) * 100,
									)}%`,
									backgroundColor: CATEGORY_COLORS[item.category] || "#9ca3af",
								}}
							/>
						</div>
					</div>
				))}
				{activities.length === 0 ? (
					<p className="text-sm text-[var(--thread-muted)]">当前周期暂无活动数据</p>
				) : null}
			</div>
		</StatsCard>
	);
}
