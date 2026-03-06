"use client";

import { cn } from "@/lib/utils";
import { Button } from "@community/ui/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface TimelineRow {
	timeRange: string;
	title: string;
	description: string;
	isGap?: boolean;
	isGenerated?: boolean;
}

const BEFORE_ROWS: TimelineRow[] = [
	{
		timeRange: "09:00 - 11:00",
		title: "深度工作：功能开发",
		description: "已记录",
	},
	{
		timeRange: "11:00 - 14:30",
		title: "这段时间没有记录",
		description: "你可能忘记了补录",
		isGap: true,
	},
	{
		timeRange: "14:30 - 16:00",
		title: "会议与协作沟通",
		description: "已记录",
	},
];

const AFTER_ROWS: TimelineRow[] = [
	{
		timeRange: "09:00 - 11:00",
		title: "深度工作：功能开发",
		description: "已记录",
	},
	{
		timeRange: "11:00 - 12:00",
		title: "午餐与休息",
		description: "AI 根据上下文补全",
		isGenerated: true,
	},
	{
		timeRange: "12:00 - 14:30",
		title: "文档整理与评审",
		description: "AI 根据历史习惯补全",
		isGenerated: true,
	},
	{
		timeRange: "14:30 - 16:00",
		title: "会议与协作沟通",
		description: "已记录",
	},
];

export function GapFillerShowcase() {
	const [mode, setMode] = useState<"before" | "after">("before");
	const rows = mode === "before" ? BEFORE_ROWS : AFTER_ROWS;

	return (
		<div className="rounded-2xl border border-black/10 bg-white p-6 shadow-[0_16px_40px_rgba(0,0,0,0.06)]">
			<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
				差异化能力
			</p>
			<h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--thread-ink)]">
				你忘记记录的时间，AI 也能补上
			</h2>
			<p className="mt-2 text-sm text-[var(--thread-muted)]">
				传统时间记录最难的是“持续记”。TimeMark 会基于上下文和历史习惯，帮你快速补齐空白段。
			</p>

			<div className="mt-4 inline-flex rounded-full bg-[var(--thread-bg)] p-1">
				<button
					type="button"
					onClick={() => setMode("before")}
					className={cn(
						"rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
						mode === "before"
							? "bg-[var(--thread-ink)] text-white"
							: "text-[var(--thread-muted)] hover:text-[var(--thread-ink)]",
					)}
				>
					补全前
				</button>
				<button
					type="button"
					onClick={() => setMode("after")}
					className={cn(
						"rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
						mode === "after"
							? "bg-[var(--thread-ink)] text-white"
							: "text-[var(--thread-muted)] hover:text-[var(--thread-ink)]",
					)}
				>
					补全后
				</button>
			</div>

			<div className="mt-5 space-y-3">
				{rows.map((row) => (
					<div
						key={`${mode}-${row.timeRange}-${row.title}`}
						className={cn(
							"rounded-xl border border-black/5 bg-[var(--thread-bg)] p-3",
							row.isGap && "border-dashed border-[var(--thread-line)] bg-white",
							row.isGenerated &&
								"border-[var(--thread-accent)]/25 bg-[var(--thread-accent)]/5",
						)}
					>
						<p className="mono text-[11px] text-[var(--thread-muted)]">
							{row.timeRange}
						</p>
						<p className="mt-1 font-semibold text-[var(--thread-ink)]">{row.title}</p>
						<p className="mt-1 text-sm text-black/60">{row.description}</p>
						{row.isGenerated && (
							<span className="mono mt-2 inline-flex rounded bg-[var(--thread-accent)]/10 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--thread-accent)]">
								<Sparkles className="mr-1 h-3 w-3" />
								AI 补全
							</span>
						)}
					</div>
				))}
			</div>

			<Button
				asChild
				size="sm"
				className="mt-5 bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
			>
				<Link href="/auth/login?intent=gap-filler">
					登录体验 AI 补全
					<ArrowRight className="h-4 w-4" />
				</Link>
			</Button>
		</div>
	);
}
