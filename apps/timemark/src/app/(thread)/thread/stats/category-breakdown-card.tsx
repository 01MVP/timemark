import { formatDurationLabel, type CategoryBreakdownItem } from "./page-helpers";
import { CATEGORY_COLORS } from "./stats-config";
import { StatsCard } from "./stats-card";

interface CategoryBreakdownCardProps {
	breakdown: CategoryBreakdownItem[];
	leadingCategory: CategoryBreakdownItem | null;
}

export function CategoryBreakdownCard({ breakdown, leadingCategory }: CategoryBreakdownCardProps) {
	return (
		<StatsCard title="分类占比" description="按时长排序，突出核心投入方向" variant="muted">
			<div className="h-3 overflow-hidden rounded-full bg-black/8">
				{breakdown.length > 0 ? (
					<div className="flex h-full w-full">
						{breakdown.map((item) => (
							<div
								key={`segment-${item.category}`}
								className="h-full"
								style={{
									width: `${Math.max(0, item.ratio)}%`,
									backgroundColor: CATEGORY_COLORS[item.category] || "#9ca3af",
								}}
							/>
						))}
					</div>
				) : (
					<div className="h-full w-full bg-black/10" />
				)}
			</div>

			<div className="mt-4 rounded-lg bg-white px-3 py-2">
				<p className="text-xs text-[var(--thread-muted)]">最高占比</p>
				<p className="mono mt-1 text-base font-bold text-[var(--thread-ink)]">
					{leadingCategory
						? `${leadingCategory.category} ${leadingCategory.ratio.toFixed(0)}%`
						: "暂无分类数据"}
				</p>
			</div>

			<div className="mt-4 space-y-2.5">
				{breakdown.map((item) => (
					<div key={item.category} className="rounded-lg bg-white px-3 py-2">
						<div className="flex items-center justify-between gap-2 text-sm">
							<span className="flex min-w-0 items-center gap-2 text-[var(--thread-ink)]">
								<span
									className="h-2 w-2 rounded-full"
									style={{
										backgroundColor:
											CATEGORY_COLORS[item.category] || "#9ca3af",
									}}
								/>
								<span className="truncate">{item.category}</span>
							</span>
							<span className="mono shrink-0 font-bold text-[var(--thread-ink)]">
								{formatDurationLabel(item.minutes)} · {item.ratio.toFixed(0)}%
							</span>
						</div>
						<div className="mt-2 h-1 overflow-hidden rounded-full bg-black/8">
							<div
								className="h-full rounded-full"
								style={{
									width: `${Math.min(100, item.ratio)}%`,
									backgroundColor: CATEGORY_COLORS[item.category] || "#9ca3af",
								}}
							/>
						</div>
					</div>
				))}
				{breakdown.length === 0 ? (
					<p className="text-sm text-[var(--thread-muted)]">当前周期暂无分类数据</p>
				) : null}
			</div>
		</StatsCard>
	);
}
