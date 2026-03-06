import { CATEGORY_COLORS } from "./stats-config";

interface CategorySummaryItem {
	category: string;
	minutes: number;
}

interface CategorySummaryGridProps {
	items: CategorySummaryItem[];
	totalMinutes: number;
}

export function CategorySummaryGrid({ items, totalMinutes }: CategorySummaryGridProps) {
	return (
		<section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
			{items.slice(0, 4).map((item) => {
				const ratio = totalMinutes > 0 ? (item.minutes / totalMinutes) * 100 : 0;

				return (
					<div
						key={item.category}
						className="rounded-[12px] bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
					>
						<div className="mb-3 flex items-center justify-between">
							<span
								className="h-2.5 w-2.5 rounded-full"
								style={{
									backgroundColor: CATEGORY_COLORS[item.category] || "#9ca3af",
								}}
							/>
							<p className="mono text-lg font-bold text-[var(--thread-ink)]">
								{(item.minutes / 60).toFixed(1)}h
							</p>
						</div>
						<p className="text-sm font-bold text-[var(--thread-ink)]">
							{item.category}
						</p>
						<div className="mt-2 h-1 overflow-hidden rounded-full bg-black/8">
							<div
								className="h-full rounded-full"
								style={{
									width: `${ratio}%`,
									backgroundColor: CATEGORY_COLORS[item.category] || "#9ca3af",
								}}
							/>
						</div>
					</div>
				);
			})}
		</section>
	);
}
