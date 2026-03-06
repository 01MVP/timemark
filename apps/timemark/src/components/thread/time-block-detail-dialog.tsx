"use client";

import type { TimeBlock } from "@/types";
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
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@community/ui/ui/collapsible";
import { format } from "date-fns";
import { ChevronDown, Loader2, Pencil, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface TimeBlockDetailDialogProps {
	block: TimeBlock | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onEdit: (block: TimeBlock) => void;
	onDelete: (blockId: string) => Promise<void>;
}

function formatDuration(durationMinutes: number | null): string {
	if (durationMinutes === null || durationMinutes === undefined) {
		return "进行中";
	}

	const hours = Math.floor(durationMinutes / 60);
	const minutes = durationMinutes % 60;
	if (!hours) {
		return `${minutes} 分钟`;
	}
	if (!minutes) {
		return `${hours} 小时`;
	}
	return `${hours} 小时 ${minutes} 分钟`;
}

export function TimeBlockDetailDialog({
	block,
	open,
	onOpenChange,
	onEdit,
	onDelete,
}: TimeBlockDetailDialogProps) {
	const [isDeleting, setIsDeleting] = useState(false);
	const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);

	useEffect(() => {
		if (!open) {
			setIsDeleting(false);
			setIsTranscriptOpen(false);
		}
	}, [open]);

	const title = useMemo(() => {
		if (!block) {
			return "";
		}
		const parsedTitle = block.title?.trim();
		return parsedTitle?.length ? parsedTitle : block.activity.slice(0, 10);
	}, [block]);

	if (!block) {
		return null;
	}

	const startTime = new Date(block.startTime);
	const endTime = block.endTime ? new Date(block.endTime) : null;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle className="text-xl text-[var(--thread-ink)]">{title}</DialogTitle>
					<DialogDescription className="text-[var(--thread-muted)]">
						{format(startTime, "yyyy年M月d日 HH:mm")} -{" "}
						{endTime ? format(endTime, "HH:mm") : "现在"} ·{" "}
						{formatDuration(block.duration)}
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4">
					<div>
						<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
							活动描述
						</p>
						<p className="mt-2 text-sm leading-relaxed text-[var(--thread-ink)]">
							{block.activity}
						</p>
					</div>

					{block.transcript.trim() && (
						<Collapsible open={isTranscriptOpen} onOpenChange={setIsTranscriptOpen}>
							<div className="rounded-[12px] border border-black/5 bg-[var(--thread-bg)] p-3">
								<CollapsibleTrigger asChild>
									<button
										type="button"
										className="flex w-full items-center justify-between text-left"
									>
										<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
											完整语音记录
										</p>
										<ChevronDown
											className={`h-4 w-4 text-[var(--thread-muted)] transition-transform ${
												isTranscriptOpen ? "rotate-180" : ""
											}`}
										/>
									</button>
								</CollapsibleTrigger>
								<CollapsibleContent>
									<p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-black/70">
										{block.transcript}
									</p>
								</CollapsibleContent>
							</div>
						</Collapsible>
					)}

					{block.audioUrl && (
						<div>
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								音频
							</p>
							{/* biome-ignore lint/a11y/useMediaCaption: User-recorded preview has no generated captions. */}
							<audio className="mt-2 w-full" controls src={block.audioUrl} />
						</div>
					)}

					<div className="flex flex-wrap gap-2">
						{block.category && (
							<span className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60">
								{block.category}
							</span>
						)}
						{block.tags.map((tag) => (
							<span
								key={`${block.id}-${tag}`}
								className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60"
							>
								{tag}
							</span>
						))}
					</div>
				</div>

				<DialogFooter className="sm:justify-between">
					<Button
						type="button"
						variant="outline"
						className="border-[var(--thread-line)] bg-white hover:bg-[var(--thread-bg)]"
						onClick={() => onEdit(block)}
						disabled={isDeleting}
					>
						<Pencil className="mr-2 h-4 w-4" />
						编辑
					</Button>

					<AlertDialog>
						<AlertDialogTrigger asChild>
							<Button type="button" variant="destructive" disabled={isDeleting}>
								{isDeleting ? (
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								) : (
									<Trash2 className="mr-2 h-4 w-4" />
								)}
								删除
							</Button>
						</AlertDialogTrigger>
						<AlertDialogContent>
							<AlertDialogHeader>
								<AlertDialogTitle>确定要删除这条记录吗？</AlertDialogTitle>
								<AlertDialogDescription>
									删除后无法恢复，建议先确认时间内容。
								</AlertDialogDescription>
							</AlertDialogHeader>
							<AlertDialogFooter>
								<AlertDialogCancel>取消</AlertDialogCancel>
								<AlertDialogAction
									className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
									onClick={() => {
										setIsDeleting(true);
										void onDelete(block.id).finally(() => {
											setIsDeleting(false);
										});
									}}
								>
									删除
								</AlertDialogAction>
							</AlertDialogFooter>
						</AlertDialogContent>
					</AlertDialog>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
