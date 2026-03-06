"use client";

import { Mic, Sparkles } from "lucide-react";

const PREVIEW_BLOCKS = [
	{
		timeRange: "14:00 - 16:00",
		title: "写代码",
		category: "工作",
		duration: "2h",
	},
	{
		timeRange: "16:00 - 16:30",
		title: "开会",
		category: "工作",
		duration: "30m",
	},
];

export function VoicePreview() {
	return (
		<div className="mt-8 rounded-2xl border border-black/10 bg-white p-5 shadow-[0_16px_40px_rgba(0,0,0,0.06)]">
			<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
				就是这么简单
			</p>
			<h2 className="mt-2 text-xl font-bold text-[var(--thread-ink)] lg:text-2xl">
				说一句话，AI 帮你整理好
			</h2>

			<div className="mt-4 flex items-start gap-3 rounded-xl border border-black/5 bg-[var(--thread-bg)] p-3">
				<div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--thread-accent)]/15">
					<Mic className="h-3.5 w-3.5 text-[var(--thread-accent)]" />
				</div>
				<p className="text-sm text-[var(--thread-ink)]">
					"下午两点到四点写代码，然后开了半小时会"
				</p>
			</div>

			<div className="mt-3 flex items-center gap-2">
				<div className="h-px flex-1 bg-black/8" />
				<span className="mono flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
					<Sparkles className="h-3 w-3 text-[var(--thread-accent)]" />
					AI 解析
				</span>
				<div className="h-px flex-1 bg-black/8" />
			</div>

			<div className="mt-3 space-y-2">
				{PREVIEW_BLOCKS.map((block) => (
					<div
						key={block.timeRange}
						className="rounded-xl border border-black/5 bg-[var(--thread-bg)] p-3"
					>
						<p className="mono text-[11px] text-[var(--thread-muted)]">
							{block.timeRange}
						</p>
						<p className="mt-1 font-semibold text-[var(--thread-ink)]">{block.title}</p>
						<div className="mt-2 flex gap-2">
							<span className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60">
								{block.category}
							</span>
							<span className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60">
								{block.duration}
							</span>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
