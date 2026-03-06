"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { Check, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@community/ui/ui/button";
import { Card } from "@community/ui/ui/card";

interface GapSuggestion {
	startTime: string;
	endTime: string;
	activity: string;
	category: string;
	confidence: number;
	reasoning: string;
}

interface AIGapFillerProps {
	gapStart: string;
	gapEnd: string;
	date: string;
	onAccept: (suggestions: GapSuggestion[]) => Promise<void>;
	onCancel: () => void;
}

interface ConfidenceTone {
	label: string;
	className: string;
}

const SUGGESTION_REQUEST_TIMEOUT_MS = 20_000;

function getConfidenceTone(confidence: number): ConfidenceTone {
	if (confidence >= 0.8) {
		return {
			label: "高把握",
			className:
				"border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/30 dark:bg-emerald-950/30 dark:text-emerald-300",
		};
	}

	if (confidence >= 0.5) {
		return {
			label: "中等把握",
			className:
				"border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/30 dark:bg-amber-950/30 dark:text-amber-300",
		};
	}

	return {
		label: "低把握",
		className:
			"border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900/30 dark:bg-orange-950/30 dark:text-orange-300",
	};
}

export function AIGapFiller({ gapStart, gapEnd, date, onAccept, onCancel }: AIGapFillerProps) {
	const [loading, setLoading] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [suggestions, setSuggestions] = useState<GapSuggestion[]>([]);
	const [selectedSuggestions, setSelectedSuggestions] = useState<Set<number>>(new Set());
	const suggestAbortRef = useRef<AbortController | null>(null);
	const suggestTimeoutRef = useRef<number | null>(null);

	const gapRangeLabel = useMemo(
		() => `${format(new Date(gapStart), "HH:mm")} - ${format(new Date(gapEnd), "HH:mm")}`,
		[gapStart, gapEnd],
	);
	const dateLabel = useMemo(() => format(new Date(`${date}T00:00:00`), "M月d日"), [date]);

	useEffect(() => {
		return () => {
			suggestAbortRef.current?.abort();
			if (suggestTimeoutRef.current) {
				window.clearTimeout(suggestTimeoutRef.current);
			}
		};
	}, []);

	const handleGetSuggestions = async () => {
		suggestAbortRef.current?.abort();
		if (suggestTimeoutRef.current) {
			window.clearTimeout(suggestTimeoutRef.current);
		}

		const controller = new AbortController();
		let didTimeout = false;
		suggestAbortRef.current = controller;
		setLoading(true);

		try {
			suggestTimeoutRef.current = window.setTimeout(() => {
				didTimeout = true;
				controller.abort();
			}, SUGGESTION_REQUEST_TIMEOUT_MS);

			const response = await fetch("/api/gap-filler/suggest", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ gapStart, gapEnd, date }),
				signal: controller.signal,
			});

			if (!response.ok) {
				throw new Error("Failed to get suggestions");
			}

			const data = await response.json();
			setSuggestions(data.suggestions);
			setSelectedSuggestions(new Set(data.suggestions.map((_: unknown, i: number) => i)));
		} catch (error) {
			if (error instanceof Error && error.name === "AbortError") {
				if (didTimeout) {
					toast.error("AI 推测超时，请重试");
				}
				return;
			}
			console.error("Error getting suggestions:", error);
			toast.error("AI推测失败，请稍后重试");
		} finally {
			if (suggestTimeoutRef.current) {
				window.clearTimeout(suggestTimeoutRef.current);
				suggestTimeoutRef.current = null;
			}
			if (suggestAbortRef.current === controller) {
				suggestAbortRef.current = null;
			}
			setLoading(false);
		}
	};

	const handleCancel = () => {
		suggestAbortRef.current?.abort();
		if (suggestTimeoutRef.current) {
			window.clearTimeout(suggestTimeoutRef.current);
			suggestTimeoutRef.current = null;
		}
		onCancel();
	};

	const handleAccept = async () => {
		const selected = suggestions.filter((_, i) => selectedSuggestions.has(i));
		if (selected.length === 0) {
			toast.error("请至少选择一个建议");
			return;
		}

		try {
			setSubmitting(true);
			await onAccept(selected);
			toast.success("已添加时间块");
		} catch (error) {
			console.error("Error accepting suggestions:", error);
			toast.error("添加失败，请重试");
		} finally {
			setSubmitting(false);
		}
	};

	const toggleSuggestion = (index: number) => {
		const newSelected = new Set(selectedSuggestions);
		if (newSelected.has(index)) {
			newSelected.delete(index);
		} else {
			newSelected.add(index);
		}
		setSelectedSuggestions(newSelected);
	};

	return (
		<Card className="rounded-[12px] border border-black/10 bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
			<div className="flex items-start justify-between gap-3">
				<div className="flex items-start gap-3">
					<div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--thread-bg)] text-[var(--thread-accent)]">
						<Sparkles className="h-4 w-4" />
					</div>
					<div>
						<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
							AI 补全空白段
						</p>
						<h3 className="mt-1 text-base font-bold text-[var(--thread-ink)]">
							{dateLabel} · {gapRangeLabel}
						</h3>
						<p className="mt-1 text-sm text-[var(--thread-muted)]">
							基于前后活动、历史习惯和默认时间块进行推测。
						</p>
					</div>
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={handleCancel}
					className="h-8 w-8 rounded-full text-[var(--thread-muted)] hover:bg-[var(--thread-bg)] hover:text-[var(--thread-ink)]"
					disabled={submitting}
				>
					<X className="h-4 w-4" />
				</Button>
			</div>

			{suggestions.length === 0 ? (
				<div className="mt-4 rounded-[10px] border border-dashed border-black/10 bg-[var(--thread-bg)]/70 p-4">
					<p className="text-sm text-[var(--thread-muted)]">
						点击开始推测后，会自动生成 1-3 条建议并默认选中。
					</p>
					<div className="mt-4 flex flex-wrap justify-end gap-2">
						<Button
							type="button"
							variant="outline"
							onClick={handleCancel}
							className="border-black/15 bg-white hover:bg-[var(--thread-bg)]"
							disabled={submitting}
						>
							先不处理
						</Button>
						<Button
							type="button"
							onClick={handleGetSuggestions}
							disabled={loading}
							className="bg-[var(--thread-ink)] text-white hover:bg-[var(--thread-accent)]"
						>
							{loading ? (
								<Loader2 className="h-4 w-4 animate-spin" />
							) : (
								<Sparkles className="h-4 w-4" />
							)}
							开始推测
						</Button>
					</div>
				</div>
			) : (
				<div className="mt-4 space-y-3">
					{suggestions.map((suggestion, index) => {
						const tone = getConfidenceTone(suggestion.confidence);
						const confidencePercent = Math.round(suggestion.confidence * 100);

						return (
							<button
								type="button"
								key={`${suggestion.startTime}-${suggestion.endTime}-${suggestion.activity}-${suggestion.category}`}
								onClick={() => toggleSuggestion(index)}
								className={cn(
									"w-full rounded-[10px] border p-3 text-left transition-all",
									selectedSuggestions.has(index)
										? "border-[var(--thread-accent)]/45 bg-white shadow-[0_4px_12px_rgba(0,0,0,0.05)]"
										: "border-black/10 bg-[var(--thread-bg)]/70 hover:border-black/20",
								)}
							>
								<div className="flex items-start gap-3">
									<div
										className={cn(
											"mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
											selectedSuggestions.has(index)
												? "border-[var(--thread-accent)] bg-[var(--thread-accent)] text-white"
												: "border-black/20 bg-white text-transparent",
										)}
									>
										<Check className="h-3 w-3" />
									</div>

									<div className="min-w-0 flex-1">
										<div className="flex flex-wrap items-center gap-1.5">
											<span className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/70">
												{suggestion.startTime} - {suggestion.endTime}
											</span>
											<span className="rounded-md border border-black/10 bg-white px-1.5 py-0.5 text-[10px] font-medium text-black/70">
												{suggestion.category}
											</span>
											<span
												className={cn(
													"rounded-md border px-1.5 py-0.5 text-[10px] font-medium",
													tone.className,
												)}
											>
												{tone.label} · {confidencePercent}%
											</span>
										</div>
										<p className="mt-2 text-sm font-semibold text-[var(--thread-ink)]">
											{suggestion.activity}
										</p>
										<p className="mt-1 text-xs leading-5 text-[var(--thread-muted)]">
											{suggestion.reasoning}
										</p>
									</div>
								</div>
							</button>
						);
					})}

					<div className="flex flex-col gap-2 border-t border-black/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
						<p className="text-xs text-[var(--thread-muted)]">
							已选择 {selectedSuggestions.size}/{suggestions.length} 条建议
						</p>
						<div className="flex gap-2">
							<Button
								type="button"
								variant="outline"
								onClick={handleGetSuggestions}
								disabled={loading || submitting}
								className="border-black/15 bg-white hover:bg-[var(--thread-bg)]"
							>
								{loading ? (
									<Loader2 className="h-4 w-4 animate-spin" />
								) : (
									<RefreshCw className="h-4 w-4" />
								)}
								重新推测
							</Button>
							<Button
								type="button"
								onClick={handleAccept}
								disabled={selectedSuggestions.size === 0 || loading || submitting}
								className="bg-[var(--thread-ink)] text-white hover:bg-[var(--thread-accent)]"
							>
								{submitting ? (
									<Loader2 className="h-4 w-4 animate-spin" />
								) : (
									<Check className="h-4 w-4" />
								)}
								添加所选建议
							</Button>
						</div>
					</div>
				</div>
			)}
		</Card>
	);
}
