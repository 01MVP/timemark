import {
	formatDurationLabel,
	getLifeWheelLevel,
	getRadarLabelPoint,
	getRadarPoint,
} from "./page-helpers";
import { StatsCard } from "./stats-card";

interface LifeWheelDatum {
	key: string;
	label: string;
	score: number;
	actual: number;
	ideal: number;
}

interface LifeWheelCardProps {
	items: LifeWheelDatum[];
}

export function LifeWheelCard({ items }: LifeWheelCardProps) {
	const balanceScore =
		items.reduce((sum, item) => sum + item.score, 0) / Math.max(items.length, 1);
	const radarCenter = 120;
	const radarRadius = 78;
	const radarGridLevels = [0.2, 0.4, 0.6, 0.8, 1];
	const radarLabelPoints = items.map((item, index) => ({
		...item,
		...getRadarLabelPoint(index, items.length, radarCenter, radarRadius),
	}));
	const radarDataPoints = items.map((item, index) => {
		const point = getRadarPoint(
			index,
			items.length,
			Math.max(0, Math.min(item.score / 10, 1)),
			radarCenter,
			radarRadius,
		);
		return `${point.x},${point.y}`;
	});

	return (
		<StatsCard
			title="生活轮平衡（8 维）"
			headerRight={
				<div className="text-right">
					<p className="text-xs text-[var(--thread-muted)]">满分 10</p>
					<p className="mono mt-1 text-xs font-bold text-[var(--thread-ink)]">
						平衡指数 {balanceScore.toFixed(1)}
					</p>
				</div>
			}
		>
			<div className="grid items-center gap-4 lg:grid-cols-[280px_1fr]">
				<div className="mx-auto">
					<svg width="240" height="240" viewBox="0 0 240 240">
						<title>生活轮平衡雷达图</title>
						{radarGridLevels.map((level) => {
							const points = items
								.map((_, index) =>
									getRadarPoint(
										index,
										items.length,
										level,
										radarCenter,
										radarRadius,
									),
								)
								.map((point) => `${point.x},${point.y}`)
								.join(" ");

							return (
								<polygon
									key={level}
									points={points}
									fill="none"
									stroke="rgba(0,0,0,0.08)"
									strokeWidth="1"
								/>
							);
						})}
						{items.map((item, index) => {
							const point = getRadarPoint(
								index,
								items.length,
								1,
								radarCenter,
								radarRadius,
							);
							return (
								<line
									key={`axis-${item.key}`}
									x1={radarCenter}
									y1={radarCenter}
									x2={point.x}
									y2={point.y}
									stroke="rgba(0,0,0,0.08)"
									strokeWidth="1"
								/>
							);
						})}
						<polygon
							points={radarDataPoints.join(" ")}
							fill="rgba(185,43,39,0.2)"
							stroke="rgba(185,43,39,0.9)"
							strokeWidth="2"
						/>
						{items.map((item, index) => {
							const point = getRadarPoint(
								index,
								items.length,
								Math.max(0, Math.min(item.score / 10, 1)),
								radarCenter,
								radarRadius,
							);
							return (
								<circle
									key={item.key}
									cx={point.x}
									cy={point.y}
									r="3"
									fill="var(--thread-accent)"
								/>
							);
						})}
						{radarLabelPoints.map((item) => (
							<text
								key={`label-${item.key}`}
								x={item.x}
								y={item.y}
								fill="rgba(44,41,38,0.72)"
								fontSize="11"
								textAnchor={
									item.x > radarCenter + 6
										? "start"
										: item.x < radarCenter - 6
											? "end"
											: "middle"
								}
								dominantBaseline="middle"
							>
								{item.label}
							</text>
						))}
					</svg>
				</div>
				<div className="grid gap-2 sm:grid-cols-2">
					{items.map((item) => (
						<div key={item.key} className="rounded-lg bg-[var(--thread-bg)] px-3 py-2">
							<div className="flex items-center justify-between gap-2">
								<p className="text-xs text-[var(--thread-muted)]">{item.label}</p>
								<p className="mono text-sm font-bold text-[var(--thread-ink)]">
									{item.score.toFixed(1)}
								</p>
							</div>
							<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/8">
								<div
									className="h-full rounded-full bg-[var(--thread-accent)]"
									style={{
										width: `${Math.min(100, item.score * 10)}%`,
									}}
								/>
							</div>
							<p className="mt-1 text-[11px] text-[var(--thread-muted)]">
								日均 {formatDurationLabel(item.actual)} / 目标{" "}
								{formatDurationLabel(item.ideal)}
							</p>
							<p className="text-[11px] text-[var(--thread-muted)]">
								{getLifeWheelLevel(item.score)}
							</p>
						</div>
					))}
				</div>
			</div>
		</StatsCard>
	);
}
