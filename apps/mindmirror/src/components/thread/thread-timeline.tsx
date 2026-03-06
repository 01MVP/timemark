"use client";

import type { Gap, TimeBlock } from "@/types";
import { cn } from "@/lib/utils";
import { Button } from "@community/ui/ui/button";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@community/ui/ui/alert-dialog";
import { format } from "date-fns";
import { Clock3, Edit2, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

const CATEGORY_COLORS: Record<string, string> = {
	工作: "#3B82F6",
	学习: "#8B5CF6",
	睡眠: "#6B7280",
	饮食: "#F59E0B",
	运动: "#10B981",
	娱乐: "#EC4899",
	社交: "#F97316",
	通勤: "#84CC16",
	家务: "#06B6D4",
	个人: "#A78BFA",
	思考: "#6366F1",
	陪伴: "#F43F5E",
	购物: "#EAB308",
	医疗: "#14B8A6",
	其他: "#9CA3AF",
};

interface ThreadTimelineProps {
	timeBlocks: TimeBlock[];
	gaps: Gap[];
	onView: (block: TimeBlock) => void;
	onEdit: (block: TimeBlock) => void;
	onDelete: (blockId: string) => void;
	onFillGap: (gap: Gap) => void;
	onAIFillGap: (gap: Gap) => void;
	onStartRecord?: () => void;
}

interface NormalizedTimeBlock extends TimeBlock {
	startTime: Date;
	endTime: Date | null;
}

interface NormalizedGap extends Gap {
	startTime: Date;
	endTime: Date;
}

type TimelineItem =
	| {
			kind: "block";
			startTime: Date;
			block: NormalizedTimeBlock;
	  }
	| {
			kind: "gap";
			startTime: Date;
			gap: NormalizedGap;
	  };

function formatClockLabel(date: Date): string {
	return format(date, "HH:mm");
}

function formatDuration(durationMinutes: number | null): string {
	if (durationMinutes === null || durationMinutes === undefined) {
		return "进行中";
	}

	const hours = Math.floor(durationMinutes / 60);
	const minutes = durationMinutes % 60;

	if (!hours) {
		return `${minutes}m`;
	}

	if (!minutes) {
		return `${hours}h`;
	}

	return `${hours}h ${minutes}m`;
}

function getProgress(block: NormalizedTimeBlock, currentTimestamp: number): number | null {
	if (!block.endTime) {
		return null;
	}

	const total = block.endTime.getTime() - block.startTime.getTime();
	if (total <= 0) {
		return 0;
	}

	const elapsed = currentTimestamp - block.startTime.getTime();
	return Math.max(0, Math.min(100, Math.round((elapsed / total) * 100)));
}

export function ThreadTimeline({
	timeBlocks,
	gaps,
	onView,
	onEdit,
	onDelete,
	onFillGap,
	onAIFillGap,
	onStartRecord,
}: ThreadTimelineProps) {
	const [now, setNow] = useState(() => new Date());

	useEffect(() => {
		const timer = window.setInterval(() => {
			setNow(new Date());
		}, 15_000);

		return () => {
			window.clearInterval(timer);
		};
	}, []);

	const nowTimestamp = now.getTime();

	const normalizedBlocks: NormalizedTimeBlock[] = timeBlocks
		.map((block) => ({
			...block,
			startTime: new Date(block.startTime),
			endTime: block.endTime ? new Date(block.endTime) : null,
		}))
		.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

	const normalizedGaps: NormalizedGap[] = gaps
		.map((gap) => ({
			...gap,
			startTime: new Date(gap.startTime),
			endTime: new Date(gap.endTime),
		}))
		.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

	const activeBlockId =
		normalizedBlocks.find((block) => {
			if (!block.endTime) {
				return block.startTime.getTime() <= now.getTime();
			}
			return (
				block.startTime.getTime() <= now.getTime() &&
				block.endTime.getTime() >= now.getTime()
			);
		})?.id ?? null;

	const timelineItems: TimelineItem[] = [
		...normalizedBlocks.map((block) => ({
			kind: "block" as const,
			startTime: block.startTime,
			block,
		})),
		...normalizedGaps.map((gap) => ({
			kind: "gap" as const,
			startTime: gap.startTime,
			gap,
		})),
	].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

	if (!timelineItems.length) {
		return (
			<section className="relative rounded-[12px] border border-black/5 bg-white/60 p-8 text-center shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
				<p className="text-base text-[var(--thread-muted)]">
					还没有记录，点击下方录音按钮开始今天的第一条时间轨迹。
				</p>
				{onStartRecord && (
					<Button
						type="button"
						onClick={onStartRecord}
						className="mt-4 bg-[var(--thread-ink)] text-white hover:bg-[var(--thread-accent)]"
					>
						开始录音
					</Button>
				)}
			</section>
		);
	}

	return (
		<section className="relative">
			<div className="pointer-events-none absolute left-6 top-0 w-px bg-[var(--thread-line)] bottom-[38%] lg:left-[200px]" />
			<div className="pointer-events-none absolute bottom-0 left-6 top-[62%] w-px border-l border-dashed border-[var(--thread-line-future)] lg:left-[200px]" />

			<div className="relative">
				{timelineItems.map((item, index) => {
					const animationDelay = `${Math.min(index * 0.06, 0.36)}s`;

					if (item.kind === "gap") {
						const isFuture = item.gap.startTime.getTime() > now.getTime();

						return (
							<div
								key={`${item.kind}-${item.gap.startTime.toISOString()}`}
								className={cn(
									"animate-thread-slide-up relative mb-10",
									isFuture && "opacity-65",
								)}
								style={{ animationDelay }}
							>
								<div className="lg:flex">
									<div className="pl-12 lg:w-[200px] lg:pl-0 lg:pr-12 lg:pt-4 lg:text-right">
										<p className="mono text-xs text-[var(--thread-muted)]">
											{formatClockLabel(item.gap.startTime)} -{" "}
											{formatClockLabel(item.gap.endTime)}
										</p>
									</div>

									<div className="absolute left-[20px] top-4 h-2.5 w-2.5 rounded-full border-2 border-[var(--thread-ink)] bg-[var(--thread-bg)] lg:left-[196px]" />

									<div className="pl-12 lg:flex-1 lg:pl-12">
										<div className="max-w-2xl rounded-[12px] border border-dashed border-[var(--thread-line)] bg-white/75 p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
											<div className="flex items-start justify-between gap-3">
												<div>
													<p className="text-sm font-medium text-[var(--thread-ink)]">
														这段时间还没有记录
													</p>
													<p className="mono mt-1 text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
														Gap {formatDuration(item.gap.duration)}
													</p>
												</div>
												<div className="flex shrink-0 gap-2">
													<Button
														type="button"
														size="sm"
														variant="outline"
														className="border-[var(--thread-line)] bg-white hover:bg-[var(--thread-bg)]"
														onClick={() => onFillGap(item.gap)}
													>
														补录
													</Button>
													{item.gap.duration >= 30 && (
														<Button
															type="button"
															size="sm"
															variant="outline"
															className="border-[var(--thread-accent)]/40 text-[var(--thread-accent)] hover:bg-[var(--thread-accent)]/10"
															onClick={() => onAIFillGap(item.gap)}
														>
															<Sparkles className="mr-1 h-3.5 w-3.5" />
															AI 补全
														</Button>
													)}
												</div>
											</div>
										</div>
									</div>
								</div>
							</div>
						);
					}

					const isActive = item.block.id === activeBlockId;
					const isFuture = item.block.startTime.getTime() > now.getTime();
					const endLabel = item.block.endTime
						? formatClockLabel(item.block.endTime)
						: isFuture
							? "预计"
							: "现在";
					const parsedTitle = item.block.title?.trim() ?? "";
					const displayTitle = parsedTitle || item.block.activity.slice(0, 10);
					const progress = getProgress(item.block, nowTimestamp);

					return (
						<div
							key={item.block.id}
							className={cn(
								"animate-thread-slide-up relative mb-12",
								isFuture && "opacity-55",
							)}
							style={{ animationDelay }}
						>
							<div className="lg:flex">
								<div className="pl-12 lg:w-[200px] lg:pl-0 lg:pr-12 lg:pt-6 lg:text-right">
									<p
										className={cn(
											"mono text-xs uppercase tracking-[0.14em] text-[var(--thread-muted)]",
											isActive && "font-bold text-[var(--thread-accent)]",
										)}
									>
										{formatClockLabel(item.block.startTime)} - {endLabel}
									</p>
								</div>

								<div
									className={cn(
										"absolute left-[19px] top-6 h-2.5 w-2.5 rounded-full border-2 border-[var(--thread-ink)] bg-[var(--thread-bg)] lg:left-[195px]",
										isActive &&
											"border-[var(--thread-accent)] bg-[var(--thread-accent)] shadow-[0_0_0_8px_rgba(185,43,39,0.12)]",
									)}
								/>

								<div className="pl-12 lg:flex-1 lg:pl-12">
									<div
										className="max-w-3xl rounded-[12px] border border-black/5 border-l-4 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_28px_rgba(0,0,0,0.07)] lg:p-6"
										style={{
											borderLeftColor:
												CATEGORY_COLORS[item.block.category ?? ""] ??
												"#9CA3AF",
										}}
									>
										<div className="flex items-start justify-between gap-4">
											<button
												type="button"
												className="min-w-0 cursor-pointer text-left"
												onClick={() => onView(item.block)}
											>
												<h3 className="text-base font-bold text-[var(--thread-ink)] lg:text-lg">
													{displayTitle}
												</h3>
												<p className="mt-1 text-sm text-black/65 line-clamp-2">
													{item.block.activity}
												</p>

												<div className="mt-4 flex flex-wrap gap-2">
													{item.block.category && (
														<span className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60">
															{item.block.category}
														</span>
													)}
													<span className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60">
														{formatDuration(item.block.duration)}
													</span>
													{item.block.tags.map((tag) => (
														<span
															key={`${item.block.id}-${tag}`}
															className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60"
														>
															{tag}
														</span>
													))}
												</div>
											</button>

											<div className="flex shrink-0 gap-1">
												<Button
													type="button"
													size="icon"
													variant="ghost"
													onClick={() => onEdit(item.block)}
												>
													<Edit2 className="h-4 w-4" />
												</Button>

												<AlertDialog>
													<AlertDialogTrigger asChild>
														<Button
															type="button"
															size="icon"
															variant="ghost"
														>
															<Trash2 className="h-4 w-4" />
														</Button>
													</AlertDialogTrigger>
													<AlertDialogContent>
														<AlertDialogHeader>
															<AlertDialogTitle>
																确定要删除这条记录吗？
															</AlertDialogTitle>
															<AlertDialogDescription>
																删除后无法恢复，建议先确认时间内容。
															</AlertDialogDescription>
														</AlertDialogHeader>
														<AlertDialogFooter>
															<AlertDialogCancel>
																取消
															</AlertDialogCancel>
															<AlertDialogAction
																className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
																onClick={() =>
																	onDelete(item.block.id)
																}
															>
																删除
															</AlertDialogAction>
														</AlertDialogFooter>
													</AlertDialogContent>
												</AlertDialog>
											</div>
										</div>

										{isActive && (
											<div className="mt-4 h-1.5 overflow-hidden rounded-full bg-black/8">
												{progress === null ? (
													<div className="h-full w-full rounded-full bg-[var(--thread-accent)]/60 animate-pulse" />
												) : (
													<div
														className="h-full rounded-full bg-[var(--thread-accent)] transition-[width] duration-1000 ease-out"
														style={{
															width: `${progress}%`,
														}}
													/>
												)}
											</div>
										)}
									</div>
								</div>
							</div>
						</div>
					);
				})}
			</div>

			<div className="mt-4 flex items-center gap-2 pl-12 text-xs text-[var(--thread-muted)] lg:pl-0">
				<Clock3 className="h-3.5 w-3.5" />
				<span className="mono uppercase tracking-[0.14em]">
					持续记录，时间会变成可回看的轨迹
				</span>
			</div>
		</section>
	);
}
