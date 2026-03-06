import { Button } from "@community/ui/ui/button";
import { Quote } from "lucide-react";

import { StatsCard } from "./stats-card";

interface AiDailyReportCardProps {
	summary: string | null;
	isLoading: boolean;
	onGenerate: () => void;
}

export function AiDailyReportCard({ summary, isLoading, onGenerate }: AiDailyReportCardProps) {
	return (
		<StatsCard title="AI 日报" variant="dark">
			<div className="flex items-start gap-4">
				<Quote className="mt-1 h-6 w-6 shrink-0 text-white/30" />
				<div className="flex-1">
					{summary ? (
						<p className="text-base leading-relaxed text-white/90">{summary}</p>
					) : (
						<div>
							<p className="text-sm leading-relaxed text-white/75">
								还没有生成今天的智能日报，点击按钮生成一份结构化复盘。
							</p>
							<Button
								type="button"
								onClick={onGenerate}
								disabled={isLoading}
								className="mt-3 bg-white text-[var(--thread-ink)] hover:bg-white/90"
							>
								{isLoading ? "生成中..." : "生成 AI 日报"}
							</Button>
						</div>
					)}
					<p className="mono mt-4 text-right text-[11px] uppercase tracking-[0.14em] text-white/45">
						— 时刻助手
					</p>
				</div>
			</div>
		</StatsCard>
	);
}
