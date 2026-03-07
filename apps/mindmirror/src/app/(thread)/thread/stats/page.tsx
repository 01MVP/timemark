"use client";

import { useMirrorReport } from "@/hooks/use-mirror-report";
import { useSession } from "@/lib/auth-client";
import { Button } from "@community/ui/ui/button";
import { format } from "date-fns";
import {
	ArrowUpRight,
	Bot,
	Loader2,
	MessageCircle,
	MoonStar,
	RefreshCcw,
	Send,
	Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

function formatScore(score: number): string {
	if (score >= 85) {
		return "高度一致";
	}
	if (score >= 70) {
		return "基本一致";
	}
	if (score >= 55) {
		return "部分一致";
	}
	return "偏离目标";
}

function scoreColor(score: number): string {
	if (score >= 85) {
		return "text-emerald-700 bg-emerald-50 border-emerald-100";
	}
	if (score >= 70) {
		return "text-cyan-700 bg-cyan-50 border-cyan-100";
	}
	if (score >= 55) {
		return "text-amber-700 bg-amber-50 border-amber-100";
	}
	return "text-rose-700 bg-rose-50 border-rose-100";
}

export default function ThreadStatsPage() {
	const { data: session } = useSession();
	const userId = session?.user?.id;
	const [selectedDateText, setSelectedDateText] = useState(() =>
		format(new Date(), "yyyy-MM-dd"),
	);
	const [chatInput, setChatInput] = useState("");

	const selectedDate = useMemo(
		() => new Date(`${selectedDateText}T00:00:00`),
		[selectedDateText],
	);

	const {
		report,
		chatMessages,
		isLoading,
		isGenerating,
		isChatting,
		error,
		generateReport,
		sendMessage,
	} = useMirrorReport(userId, selectedDate);

	const handleGenerateReport = async (force = false) => {
		try {
			await generateReport(force);
			toast.success(force ? "报告已刷新" : "心镜报告已生成");
		} catch (generateError) {
			console.error("Failed to generate mirror report:", generateError);
			toast.error("生成失败，请稍后重试");
		}
	};

	const handleSend = async () => {
		const message = chatInput.trim();
		if (!message) {
			return;
		}

		try {
			setChatInput("");
			await sendMessage(message);
		} catch (chatError) {
			console.error("Failed to send mirror chat message:", chatError);
			toast.error("发送失败，请稍后重试");
		}
	};

	if (isLoading || !userId) {
		return (
			<div className="flex min-h-[45vh] items-center justify-center">
				<Loader2 className="h-8 w-8 animate-spin text-[var(--thread-muted)]" />
			</div>
		);
	}

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6">
			<section className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
							夜间 AI 心镜
						</p>
						<h1 className="mt-2 text-2xl font-bold text-[var(--thread-ink)]">
							{report ? "你的每日镜像报告" : "今晚还没有镜像报告"}
						</h1>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<input
							type="date"
							value={selectedDateText}
							onChange={(event) => setSelectedDateText(event.target.value)}
							max={format(new Date(), "yyyy-MM-dd")}
							className="rounded-[10px] border border-black/10 bg-[var(--thread-bg)] px-3 py-2 text-sm text-[var(--thread-ink)]"
						/>
						<Button
							onClick={() => handleGenerateReport(false)}
							disabled={isGenerating}
							className="bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
						>
							{isGenerating ? (
								<>
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									生成中...
								</>
							) : (
								<>
									<MoonStar className="mr-2 h-4 w-4" />
									生成报告
								</>
							)}
						</Button>
						{report && (
							<Button
								variant="outline"
								onClick={() => handleGenerateReport(true)}
								disabled={isGenerating}
							>
								<RefreshCcw className="mr-2 h-4 w-4" />
								重新分析
							</Button>
						)}
					</div>
				</div>
				{error && <p className="mt-3 text-sm text-red-600">{error}</p>}
			</section>

			{!report ? (
				<section className="rounded-[16px] border border-black/5 bg-white p-8 text-center shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
					<Sparkles className="mx-auto h-6 w-6 text-[var(--thread-accent)]" />
					<p className="mt-4 text-sm text-[var(--thread-muted)]">
						先完成今天的语音记录，或点「生成报告」让 AI 先给你一版镜像总结。
					</p>
				</section>
			) : (
				<>
					<section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
						<div className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								今日总结
							</p>
							<p className="mt-3 text-sm leading-7 text-[var(--thread-ink)]">
								{report.summary}
							</p>
							<div className="mt-5 rounded-[12px] border border-[var(--thread-accent)]/20 bg-[var(--thread-accent)]/5 p-4">
								<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
									镜中回响
								</p>
								<p className="mt-2 text-sm leading-7 text-[var(--thread-ink)]">
									{report.mirrorInsight}
								</p>
							</div>
						</div>

						<div className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								今天的时间花在哪
							</p>
							<div className="mt-4 space-y-3">
								{report.timeDistribution.length === 0 ? (
									<p className="text-sm text-[var(--thread-muted)]">
										暂无可分析数据
									</p>
								) : (
									report.timeDistribution.map((item) => (
										<div key={item.category}>
											<div className="mb-1 flex items-center justify-between text-xs text-[var(--thread-muted)]">
												<span>{item.category}</span>
												<span>
													{item.minutes} 分钟 · {item.percentage}%
												</span>
											</div>
											<div className="h-2 rounded-full bg-[var(--thread-bg)]">
												<div
													className="h-2 rounded-full bg-[var(--thread-accent)]"
													style={{
														width: `${Math.min(item.percentage, 100)}%`,
													}}
												/>
											</div>
										</div>
									))
								)}
							</div>
						</div>
					</section>

					<section className="grid gap-4 lg:grid-cols-2">
						<div className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								原则对齐度
							</p>
							<div className="mt-4 space-y-3">
								{report.principleAlignment.map((item) => (
									<div
										key={item.principle}
										className="rounded-[12px] border border-black/10 bg-[var(--thread-bg)] p-4"
									>
										<div className="flex items-center justify-between gap-3">
											<p className="text-sm font-semibold text-[var(--thread-ink)]">
												{item.principle}
											</p>
											<span
												className={`rounded-full border px-2 py-1 text-xs font-medium ${scoreColor(item.score)}`}
											>
												{item.score} · {formatScore(item.score)}
											</span>
										</div>
										<p className="mt-2 text-xs text-[var(--thread-muted)]">
											证据：{item.evidence}
										</p>
										<p className="mt-1 text-xs text-[var(--thread-muted)]">
											建议：{item.suggestion}
										</p>
									</div>
								))}
							</div>
						</div>

						<div className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								关键问题与明日动作
							</p>
							<div className="mt-4 space-y-4">
								<div>
									<p className="text-sm font-semibold text-[var(--thread-ink)]">
										关键问题
									</p>
									<ul className="mt-2 space-y-2 text-sm text-[var(--thread-muted)]">
										{report.keyIssues.map((item) => (
											<li key={item} className="flex gap-2">
												<ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[var(--thread-accent)]" />
												<span>{item}</span>
											</li>
										))}
									</ul>
								</div>

								<div>
									<p className="text-sm font-semibold text-[var(--thread-ink)]">
										行动建议
									</p>
									<ul className="mt-2 space-y-2 text-sm text-[var(--thread-muted)]">
										{report.suggestions.map((item) => (
											<li key={item} className="flex gap-2">
												<ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[var(--thread-accent)]" />
												<span>{item}</span>
											</li>
										))}
									</ul>
								</div>
							</div>
						</div>
					</section>

					<section className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
						<div className="mb-4 flex items-center gap-2">
							<MessageCircle className="h-4 w-4 text-[var(--thread-accent)]" />
							<h2 className="text-lg font-bold text-[var(--thread-ink)]">
								基于今日报告继续聊
							</h2>
						</div>

						<div className="max-h-80 space-y-3 overflow-y-auto rounded-[12px] bg-[var(--thread-bg)] p-4">
							<div className="rounded-[10px] border border-[var(--thread-accent)]/20 bg-white p-3">
								<p className="text-xs text-[var(--thread-muted)]">心镜建议追问</p>
								<p className="mt-1 text-sm text-[var(--thread-ink)]">
									{report.chatStarter}
								</p>
							</div>
							{chatMessages.length === 0 ? (
								<div className="rounded-[10px] border border-dashed border-black/10 bg-white p-3 text-sm text-[var(--thread-muted)]">
									输入你的问题，我会基于今天的报告继续陪你看见自己。
								</div>
							) : (
								chatMessages.map((item) => (
									<div
										key={item.id}
										className={`rounded-[10px] p-3 text-sm leading-6 ${
											item.role === "assistant"
												? "border border-[var(--thread-accent)]/20 bg-white text-[var(--thread-ink)]"
												: "bg-black/[0.03] text-[var(--thread-ink)]"
										}`}
									>
										<div className="mb-1 flex items-center gap-1 text-[11px] text-[var(--thread-muted)]">
											{item.role === "assistant" ? (
												<Bot className="h-3.5 w-3.5" />
											) : (
												<MessageCircle className="h-3.5 w-3.5" />
											)}
											<span>{item.role === "assistant" ? "心镜" : "我"}</span>
										</div>
										{item.content}
									</div>
								))
							)}
						</div>

						<div className="mt-4 flex gap-2">
							<input
								type="text"
								value={chatInput}
								onChange={(event) => setChatInput(event.target.value)}
								onKeyDown={(event) => {
									if (event.key === "Enter") {
										event.preventDefault();
										void handleSend();
									}
								}}
								placeholder="例如：我今天最该先调整哪个习惯？"
								className="h-11 flex-1 rounded-[10px] border border-black/10 bg-[var(--thread-bg)] px-3 text-sm text-[var(--thread-ink)] outline-none transition focus:border-[var(--thread-accent)]"
							/>
							<Button
								onClick={() => void handleSend()}
								disabled={isChatting || chatInput.trim().length === 0}
								className="bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
							>
								{isChatting ? (
									<Loader2 className="h-4 w-4 animate-spin" />
								) : (
									<Send className="h-4 w-4" />
								)}
							</Button>
						</div>
					</section>
				</>
			)}
		</div>
	);
}
