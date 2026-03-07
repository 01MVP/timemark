"use client";

import { useSession } from "@/lib/auth-client";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { ChevronDown, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface TimeBlock {
	activity: string;
	title?: string;
	startTime: string;
	endTime: string;
	category?: string;
}

interface ParsedJson {
	status?: string;
	timeBlocks?: TimeBlock[];
	quickNotes?: string[];
	errorMessage?: string;
}

interface TranscriptItem {
	id: string;
	transcript: string;
	parsedJson: ParsedJson | null;
	parsedCount: number;
	createdAt: string;
}

function TranscriptCard({ item }: { item: TranscriptItem }) {
	const [open, setOpen] = useState(false);
	const status = item.parsedJson?.status;
	const isProcessing = status === "processing";
	const isFailed = status === "failed";
	const blocks = item.parsedJson?.timeBlocks ?? [];
	const notes = item.parsedJson?.quickNotes ?? [];

	return (
		<div className="rounded-[12px] border border-black/5 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0 flex-1">
					<p className="mono text-[10px] uppercase tracking-[0.12em] text-[var(--thread-muted)]">
						{format(new Date(item.createdAt), "M月d日 HH:mm", {
							locale: zhCN,
						})}
						{isProcessing ? (
							<span className="ml-2 text-amber-600">· 解析中</span>
						) : isFailed ? (
							<span className="ml-2 text-red-600">· 解析失败</span>
						) : item.parsedCount > 0 ? (
							<span className="ml-2 text-[var(--thread-accent)]">
								→ {item.parsedCount} 个时间块
							</span>
						) : null}
					</p>
					<p className="mt-1 line-clamp-2 text-sm text-[var(--thread-ink)]">
						{item.transcript}
					</p>
				</div>
				{(blocks.length > 0 || notes.length > 0 || isFailed) && (
					<button
						type="button"
						onClick={() => setOpen((v) => !v)}
						className="shrink-0 rounded-full p-1 text-[var(--thread-muted)] hover:bg-[var(--thread-bg)]"
					>
						<ChevronDown
							className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
						/>
					</button>
				)}
			</div>

			{open && (
				<div className="mt-3 space-y-1.5 border-t border-black/5 pt-3">
					{blocks.map((b, i) => (
						<div
							key={`${b.startTime}-${b.endTime}-${b.title ?? b.activity ?? "block"}-${i}`}
							className="space-y-0.5 text-xs"
						>
							<div className="flex items-baseline gap-2">
								<span className="mono shrink-0 text-[10px] text-[var(--thread-muted)]">
									{b.startTime?.slice(11, 16)}–{b.endTime?.slice(11, 16)}
								</span>
								{b.title && (
									<span className="font-medium text-[var(--thread-ink)]">
										{b.title}
									</span>
								)}
								{b.category && (
									<span className="text-[var(--thread-muted)]">{b.category}</span>
								)}
							</div>
							{b.activity && b.activity !== b.title && (
								<p className="pl-[4.5rem] text-[var(--thread-muted)]">
									{b.activity}
								</p>
							)}
						</div>
					))}
					{notes.map((n) => (
						<p
							key={`${item.id}-${n}`}
							className="text-xs italic text-[var(--thread-muted)]"
						>
							随手记：{n}
						</p>
					))}
					{isFailed && item.parsedJson?.errorMessage && (
						<p className="text-xs text-red-600">
							失败原因：{item.parsedJson.errorMessage}
						</p>
					)}
				</div>
			)}
		</div>
	);
}

export default function HistoryPage() {
	const { data: session } = useSession();
	const [items, setItems] = useState<TranscriptItem[]>([]);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(1);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!session) return;
		setLoading(true);
		fetch(`/api/voice/history?page=${page}`)
			.then((r) => r.json())
			.then((data) => {
				setItems((prev) => (page === 1 ? data.items : [...prev, ...data.items]));
				setTotal(data.total);
			})
			.finally(() => setLoading(false));
	}, [session, page]);

	const hasMore = items.length < total;

	return (
		<div className="mx-auto w-full max-w-[720px]">
			<div className="mb-6 flex items-center gap-3">
				<Link
					href="/thread"
					className="text-sm text-[var(--thread-muted)] hover:text-[var(--thread-ink)]"
				>
					← 返回
				</Link>
				<h1 className="text-2xl font-bold text-[var(--thread-ink)]">解析历史</h1>
				{total > 0 && (
					<span className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
						共 {total} 条
					</span>
				)}
			</div>

			{loading && page === 1 ? (
				<div className="flex justify-center py-16">
					<Loader2 className="h-6 w-6 animate-spin text-[var(--thread-muted)]" />
				</div>
			) : items.length === 0 ? (
				<p className="py-16 text-center text-sm text-[var(--thread-muted)]">暂无解析记录</p>
			) : (
				<div className="space-y-3">
					{items.map((item) => (
						<TranscriptCard key={item.id} item={item} />
					))}
					{hasMore && (
						<button
							type="button"
							onClick={() => setPage((p) => p + 1)}
							disabled={loading}
							className="mono w-full py-3 text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)] hover:text-[var(--thread-ink)] disabled:opacity-50"
						>
							{loading ? (
								<Loader2 className="mx-auto h-4 w-4 animate-spin" />
							) : (
								"加载更多"
							)}
						</button>
					)}
				</div>
			)}
		</div>
	);
}
