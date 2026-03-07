"use client";

import { AIGapFiller } from "@/components/ai-gap-filler";
import { TimeBlockDetailDialog } from "@/components/thread/time-block-detail-dialog";
import { ThreadRecordButton } from "@/components/thread/thread-record-button";
import { ThreadTimeline } from "@/components/thread/thread-timeline";
import {
	type ThreadPrimaryRecorderCommands,
	useThreadUI,
} from "@/components/thread/thread-ui-context";
import { TimeBlockEditDialog } from "@/components/time-block-edit-dialog";
import { useTimeBlocks } from "@/hooks/use-time-blocks";
import { useSession } from "@/lib/auth-client";
import type {
	Gap,
	TimeBlock,
	TranscriptionResult,
	VoiceTranscriptResult,
	VoiceRecorderRef,
} from "@/types";
import { cn } from "@/lib/utils";
import { Button } from "@community/ui/ui/button";
import { Calendar } from "@community/ui/ui/calendar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@community/ui/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@community/ui/ui/popover";
import { addDays, format, isToday, startOfDay } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	CalendarDays,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	Loader2,
	Quote,
	X,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const VoiceRecorder = dynamic(
	() =>
		import("@/components/voice-recorder").then((mod) => ({
			default: mod.VoiceRecorder,
		})),
	{
		ssr: false,
		loading: () => (
			<div className="flex items-center justify-center py-8">
				<Loader2 className="h-6 w-6 animate-spin" />
			</div>
		),
	},
);

function getQuickNotesTitle(date: Date): string {
	return isToday(date) ? "今日随手记" : `${format(date, "M月d日")}随手记`;
}

function ThreadHomeContent() {
	const { data: session } = useSession();
	const userId = session?.user?.id;
	const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));
	const [recordMode, setRecordMode] = useState<"voice" | "text">("voice");
	const [textInput, setTextInput] = useState("");
	const voiceRecorderRef = useRef<VoiceRecorderRef>(null);
	const [isCreating, setIsCreating] = useState(false);
	const [isParsingText, setIsParsingText] = useState(false);
	const [isEditing, setIsEditing] = useState(false);
	const [editingBlock, setEditingBlock] = useState<TimeBlock | null>(null);
	const [viewingBlock, setViewingBlock] = useState<TimeBlock | null>(null);
	const [currentGap, setCurrentGap] = useState<{
		startTime: Date;
		endTime: Date;
	} | null>(null);
	const [aiGapFilling, setAiGapFilling] = useState<Gap | null>(null);
	const [isQuickNotesOpen, setIsQuickNotesOpen] = useState(false);
	const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

	const {
		timeBlocks,
		gaps,
		quickNotes,
		pendingVoiceTranscripts,
		isLoading,
		error,
		createTimeBlocksBatch,
		updateTimeBlock,
		deleteTimeBlock,
		refetch,
	} = useTimeBlocks(userId, selectedDate);

	const {
		isRecorderOpen,
		closeRecorder,
		openRecorder,
		onRecorderOpenedRef,
		recorderState,
		setRecorderState,
		setPrimaryRecorderCommands,
	} = useThreadUI();
	const isRecorderSubmitting = isParsingText || isCreating;
	const shouldBlockRecorderClose =
		recorderState.isRecording || recorderState.isProcessing || isRecorderSubmitting;
	const isRecorderControlsDisabled = isParsingText || recorderState.isProcessing;

	const handleRequestCloseRecorder = () => {
		if (recorderState.isRecording) {
			toast.info("录音进行中，请先结束录音");
			return;
		}
		if (recorderState.isProcessing || isRecorderSubmitting) {
			toast.info("正在处理内容，请稍候");
			return;
		}
		closeRecorder();
	};

	useEffect(() => {
		onRecorderOpenedRef.current = () => {
			if (currentGap) {
				return;
			}
			voiceRecorderRef.current?.startRecording();
		};

		return () => {
			onRecorderOpenedRef.current = null;
		};
	}, [currentGap, onRecorderOpenedRef]);

	useEffect(() => {
		const primaryCommands: ThreadPrimaryRecorderCommands = {
			startFromPrimary: () => {
				setRecordMode("voice");
				setCurrentGap(null);

				if (!isRecorderOpen) {
					openRecorder();
					return;
				}

				voiceRecorderRef.current?.startRecording();
			},
			stopFromPrimary: () => {
				if (!recorderState.isRecording) {
					return;
				}
				voiceRecorderRef.current?.stopRecording();
			},
			canPrimaryStart: () => {
				if (recorderState.isProcessing || isRecorderSubmitting) {
					return {
						ok: false,
						reason: "正在处理内容，请稍候",
					};
				}

				if (recorderState.isRecording) {
					return {
						ok: false,
						reason: "录音进行中，请再次点击结束录音",
					};
				}

				return { ok: true };
			},
		};

		setPrimaryRecorderCommands(primaryCommands);
		return () => {
			setPrimaryRecorderCommands(null);
		};
	}, [
		isRecorderOpen,
		openRecorder,
		recorderState.isProcessing,
		recorderState.isRecording,
		setPrimaryRecorderCommands,
		isRecorderSubmitting,
	]);

	useEffect(() => {
		if (!isRecorderOpen && currentGap) {
			setCurrentGap(null);
		}
	}, [isRecorderOpen, currentGap]);

	useEffect(() => {
		if (pendingVoiceTranscripts.length === 0) {
			return;
		}

		const timer = window.setInterval(() => {
			void refetch();
		}, 4000);

		return () => {
			window.clearInterval(timer);
		};
	}, [pendingVoiceTranscripts.length, refetch]);

	const handleTranscript = (data: VoiceTranscriptResult) => {
		const transcript = data.transcript.trim();
		if (!transcript) {
			toast.error("语音识别失败，请重试");
			return;
		}

		const referenceTime = getParseReferenceTime();
		const gapSnapshot = currentGap
			? {
					startTime: new Date(currentGap.startTime),
					endTime: new Date(currentGap.endTime),
				}
			: null;

		closeRecorder();
		setCurrentGap(null);

		void (async () => {
			const toastId = toast.loading("已提交，后台解析中...");
			try {
				setIsCreating(true);

				const response = await fetch("/api/voice/submit", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						text: transcript,
						audioUrl: data.audioUrl,
						recordingStartTime: referenceTime.toISOString(),
						timezoneOffset: referenceTime.getTimezoneOffset(),
						gapStartTime: gapSnapshot?.startTime.toISOString(),
						gapEndTime: gapSnapshot?.endTime.toISOString(),
					}),
					keepalive: true,
				});
				if (!response.ok) {
					throw new Error("Failed to submit transcript");
				}

				toast.success("录音已提交，稍后自动出现在时间线", { id: toastId });
				await refetch();
			} catch (error) {
				console.error("Failed to submit transcript:", error);
				toast.error("提交失败，请重试", { id: toastId });
			} finally {
				setIsCreating(false);
			}
		})();
	};

	const handleFillGap = (gap: Gap) => {
		const normalizedGap = {
			startTime: new Date(gap.startTime),
			endTime: new Date(gap.endTime),
		};

		setRecordMode("voice");
		setCurrentGap(normalizedGap);
		openRecorder();

		window.setTimeout(() => {
			voiceRecorderRef.current?.startRecording(normalizedGap);
		}, 100);
	};

	const handleAIFillGap = (gap: Gap) => {
		setAiGapFilling(gap);
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const handleAcceptAISuggestions = async (
		suggestions: Array<{
			startTime: string;
			endTime: string;
			activity: string;
			category: string;
		}>,
	) => {
		if (!aiGapFilling) {
			return;
		}

		try {
			const date = format(new Date(aiGapFilling.startTime), "yyyy-MM-dd");
			const response = await fetch("/api/gap-filler/accept", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ suggestions, date }),
			});

			if (!response.ok) {
				throw new Error("Failed to accept suggestions");
			}

			await refetch();
			setAiGapFilling(null);
		} catch (error) {
			console.error("Failed to accept AI suggestions:", error);
			throw error;
		}
	};

	const handleDelete = async (blockId: string) => {
		try {
			await deleteTimeBlock(blockId);
			setViewingBlock((prev) => (prev?.id === blockId ? null : prev));
		} catch (error) {
			console.error("Failed to delete time block:", error);
			toast.error("删除失败，请重试");
		}
	};

	const handleSubmitEdit = async (payload: {
		startTime: string;
		endTime?: string;
		title?: string;
		activity: string;
		category?: string;
		tags?: string[];
	}) => {
		if (!editingBlock) {
			return;
		}

		try {
			setIsEditing(true);
			await updateTimeBlock(editingBlock.id, payload);
			toast.success("时间记录已更新");
			setEditingBlock(null);
		} catch (error) {
			console.error("Failed to update time block:", error);
			toast.error("更新失败，请重试");
		} finally {
			setIsEditing(false);
		}
	};

	const getParseReferenceTime = () => {
		const now = new Date();
		const context = new Date(selectedDate);
		context.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
		return context;
	};

	const handleSubmitText = async () => {
		const quickNotesTitle = getQuickNotesTitle(selectedDate);
		const transcript = textInput.trim();
		if (!transcript) {
			toast.error("请输入要解析的文本");
			return;
		}

		try {
			setIsParsingText(true);
			const referenceTime = getParseReferenceTime();
			const response = await fetch("/api/voice/parse-text", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					text: transcript,
					recordingStartTime: referenceTime.toISOString(),
					timezoneOffset: referenceTime.getTimezoneOffset(),
					gapStartTime: currentGap?.startTime.toISOString(),
					gapEndTime: currentGap?.endTime.toISOString(),
				}),
			});

			if (!response.ok) {
				throw new Error("Failed to parse text");
			}

			const data = (await response.json()) as TranscriptionResult;
			if (!data.parsed || data.parsed.length === 0) {
				if (data.quickNotes?.length) {
					toast.info(`已保存到${quickNotesTitle}（${data.quickNotes.length} 条）`);
				} else {
					toast.info("未识别到可创建的时间段");
				}
				return;
			}

			await createTimeBlocksBatch(
				data.parsed.map((block) => ({
					startTime: block.startTime,
					endTime: block.endTime,
					title: block.title,
					activity: block.activity,
					category: block.category,
					tags: block.tags || [],
					transcript: block.sourceText?.trim() || block.activity.trim(),
				})),
			);
			if (data.quickNotes?.length) {
				toast.info(`部分内容已保存到${quickNotesTitle}（${data.quickNotes.length} 条）`);
			}
			setTextInput("");
			setCurrentGap(null);
			closeRecorder();
		} catch (error) {
			console.error("Failed to create text time blocks:", error);
			toast.error("文字解析失败，请重试");
		} finally {
			setIsParsingText(false);
		}
	};

	if (isLoading || !userId) {
		return (
			<div className="flex min-h-[45vh] items-center justify-center">
				<Loader2 className="h-8 w-8 animate-spin text-[var(--thread-muted)]" />
			</div>
		);
	}

	if (error) {
		return (
			<div className="rounded-[12px] border border-black/5 bg-white p-8 text-center shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
				<p className="text-red-600">加载失败: {error}</p>
				<Button onClick={() => window.location.reload()} className="mt-4">
					重试
				</Button>
			</div>
		);
	}

	const totalMinutes = timeBlocks.reduce((sum, block) => sum + (block.duration || 0), 0);
	const dateLabel = format(selectedDate, "M月d日 EEEE", { locale: zhCN });
	const dateInputValue = format(selectedDate, "yyyy-MM-dd");
	const isTodaySelected = isToday(selectedDate);
	const quickNotesTitle = getQuickNotesTitle(selectedDate);

	return (
		<>
			<div className="mx-auto w-full max-w-[920px]">
				<header className="mb-8">
					<div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
						<div>
							<h1 className="text-3xl font-bold tracking-tight text-[var(--thread-ink)] lg:text-4xl">
								{dateLabel}
							</h1>
							<div className="mt-3 hidden items-center rounded-full border border-black/5 bg-white px-4 py-1 shadow-sm lg:inline-flex">
								<Quote className="mr-2 h-3 w-3 text-black/45" />
								<p className="text-sm italic text-black/55">专注于流动的每一秒。</p>
							</div>
						</div>
						<div className="flex flex-wrap items-center gap-2">
							<Button
								type="button"
								variant="outline"
								size="icon"
								onClick={() => {
									setSelectedDate((prev) => addDays(prev, -1));
									setIsQuickNotesOpen(false);
									setIsDatePickerOpen(false);
								}}
								className="border-black/15"
							>
								<ChevronLeft className="h-4 w-4" />
							</Button>
							<Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
								<PopoverTrigger asChild>
									<Button
										type="button"
										variant="outline"
										className="h-9 border-black/15 bg-white px-3 text-sm text-[var(--thread-ink)] hover:bg-[var(--thread-bg)]"
									>
										<CalendarDays className="mr-2 h-4 w-4 text-[var(--thread-muted)]" />
										{dateInputValue}
									</Button>
								</PopoverTrigger>
								<PopoverContent
									align="center"
									className="w-auto border-black/10 bg-white p-0"
								>
									<Calendar
										mode="single"
										selected={selectedDate}
										locale={zhCN}
										onSelect={(date) => {
											if (!date) {
												return;
											}
											setSelectedDate(startOfDay(date));
											setIsQuickNotesOpen(false);
											setIsDatePickerOpen(false);
										}}
										disabled={(date) =>
											startOfDay(date) > startOfDay(new Date())
										}
									/>
								</PopoverContent>
							</Popover>
							<Button
								type="button"
								variant="outline"
								size="icon"
								onClick={() => {
									setSelectedDate((prev) => addDays(prev, 1));
									setIsQuickNotesOpen(false);
									setIsDatePickerOpen(false);
								}}
								disabled={isTodaySelected}
								className="border-black/15"
							>
								<ChevronRight className="h-4 w-4" />
							</Button>
							{!isTodaySelected && (
								<Button
									type="button"
									variant="outline"
									onClick={() => {
										setSelectedDate(startOfDay(new Date()));
										setIsQuickNotesOpen(false);
										setIsDatePickerOpen(false);
									}}
									className="border-black/15"
								>
									回到今天
								</Button>
							)}
						</div>
					</div>
					<p className="mt-3 text-xs text-[var(--thread-muted)]">
						可左右切换日期查看历史记录；语音和文字都会按当前所选日期解析。
					</p>
				</header>

				{aiGapFilling && (
					<div className="mb-8">
						<AIGapFiller
							gapStart={new Date(aiGapFilling.startTime).toISOString()}
							gapEnd={new Date(aiGapFilling.endTime).toISOString()}
							date={format(new Date(aiGapFilling.startTime), "yyyy-MM-dd")}
							onAccept={handleAcceptAISuggestions}
							onCancel={() => setAiGapFilling(null)}
						/>
					</div>
				)}

				<ThreadTimeline
					timeBlocks={timeBlocks}
					gaps={gaps}
					onView={setViewingBlock}
					onEdit={setEditingBlock}
					onDelete={handleDelete}
					onFillGap={handleFillGap}
					onAIFillGap={handleAIFillGap}
					onStartRecord={() => {
						setRecordMode("voice");
						setCurrentGap(null);
						openRecorder();
					}}
				/>

				{timeBlocks.length > 0 && (
					<div className="mt-8 grid gap-4 sm:grid-cols-3">
						<div className="rounded-[12px] bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								记录条数
							</p>
							<p className="mt-2 text-2xl font-bold text-[var(--thread-ink)]">
								{timeBlocks.length}
							</p>
						</div>
						<div className="rounded-[12px] bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								总时长
							</p>
							<p className="mt-2 text-2xl font-bold text-[var(--thread-ink)]">
								{(totalMinutes / 60).toFixed(1)}h
							</p>
						</div>
						<div className="rounded-[12px] bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								空白段
							</p>
							<p className="mt-2 text-2xl font-bold text-[var(--thread-ink)]">
								{gaps.length}
							</p>
						</div>
					</div>
				)}

				{pendingVoiceTranscripts.length > 0 && (
					<section className="mt-8 rounded-[12px] border border-[var(--thread-accent)]/20 bg-[var(--thread-accent)]/5 p-5">
						<div className="flex items-center justify-between gap-3">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-accent)]">
								后台解析中
							</p>
							<span className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								{pendingVoiceTranscripts.length} 条
							</span>
						</div>
						<div className="mt-3 space-y-2">
							{pendingVoiceTranscripts.slice(0, 2).map((item) => (
								<div
									key={item.id}
									className="rounded-lg bg-white/80 px-3 py-2 text-sm text-[var(--thread-ink)]"
								>
									<p className="line-clamp-2">{item.transcript}</p>
									<p className="mono mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
										提交于 {format(new Date(item.createdAt), "HH:mm")}
									</p>
								</div>
							))}
						</div>
						<p className="mt-3 text-xs text-[var(--thread-muted)]">
							你可以继续记录或离开页面，解析完成后会自动出现在时间线。
						</p>
					</section>
				)}

				{quickNotes.length > 0 && (
					<section className="mt-8 rounded-[12px] border border-black/5 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
						<div className="flex items-center justify-between">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								{quickNotesTitle}
							</p>
							<span className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								{quickNotes.length} 条
							</span>
						</div>
						<div className="mt-3 space-y-2">
							{quickNotes.slice(0, 3).map((note, index) => (
								<div
									key={`${note.id}-${index}`}
									className="rounded-lg bg-[var(--thread-bg)] px-3 py-2"
								>
									<p className="text-sm leading-relaxed text-[var(--thread-ink)]">
										{note.content}
									</p>
									<p className="mono mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
										{format(new Date(note.createdAt), "HH:mm")}
									</p>
								</div>
							))}
						</div>
						{quickNotes.length > 3 && (
							<Collapsible open={isQuickNotesOpen} onOpenChange={setIsQuickNotesOpen}>
								<CollapsibleContent>
									<div className="mt-2 space-y-2">
										{quickNotes.slice(3).map((note, index) => (
											<div
												key={`${note.id}-${index + 3}`}
												className="rounded-lg bg-[var(--thread-bg)] px-3 py-2"
											>
												<p className="text-sm leading-relaxed text-[var(--thread-ink)]">
													{note.content}
												</p>
												<p className="mono mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
													{format(new Date(note.createdAt), "HH:mm")}
												</p>
											</div>
										))}
									</div>
								</CollapsibleContent>
								<CollapsibleTrigger asChild>
									<button
										type="button"
										className="mono mt-3 flex w-full items-center justify-center gap-1 text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)] hover:text-[var(--thread-ink)]"
									>
										<ChevronDown
											className={cn(
												"h-3 w-3 transition-transform",
												isQuickNotesOpen && "rotate-180",
											)}
										/>
										{isQuickNotesOpen
											? "收起"
											: `展开全部 ${quickNotes.length} 条`}
									</button>
								</CollapsibleTrigger>
							</Collapsible>
						)}
					</section>
				)}
			</div>

			<div className="mt-6 pb-32 text-center lg:pb-8">
				<Link
					href="/thread/history"
					className="mono text-[10px] uppercase tracking-[0.14em] text-[var(--thread-muted)] hover:text-[var(--thread-ink)]"
				>
					查看解析历史 →
				</Link>
			</div>

			<ThreadRecordButton />

			{isRecorderOpen && (
				<button
					type="button"
					aria-label="关闭录音弹层"
					onClick={handleRequestCloseRecorder}
					className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]"
				/>
			)}

			<div
				className={cn(
					"pointer-events-none fixed inset-x-0 bottom-[var(--thread-overlay-bottom)] z-50 mx-auto w-[min(560px,calc(100%-2rem))] rounded-2xl border border-black/5 bg-white p-6 shadow-[0_24px_64px_rgba(0,0,0,0.18)] transition-all duration-200 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:mx-0 lg:w-[420px]",
					isRecorderOpen
						? "pointer-events-auto translate-y-0 opacity-100"
						: "translate-y-6 opacity-0",
				)}
			>
				<div className="mb-4 flex items-center justify-between">
					<div>
						<h2 className="text-lg font-bold text-[var(--thread-ink)]">语音记录</h2>
						<p className="text-xs text-[var(--thread-muted)]">
							再次点击结束后会自动后台解析，你可以直接继续浏览。
						</p>
					</div>
					<div className="flex items-center gap-2">
						{recorderState.isRecording && recordMode === "voice" && (
							<Button
								type="button"
								size="sm"
								variant="destructive"
								onClick={() => voiceRecorderRef.current?.stopRecording()}
							>
								结束录音
							</Button>
						)}
						<button
							type="button"
							onClick={handleRequestCloseRecorder}
							disabled={shouldBlockRecorderClose}
							className="rounded-full p-1 text-[var(--thread-muted)] transition-colors hover:bg-[var(--thread-bg)] hover:text-[var(--thread-ink)] disabled:cursor-not-allowed disabled:opacity-45"
						>
							<X className="h-4 w-4" />
						</button>
					</div>
				</div>

				<div className="mb-4 inline-flex rounded-full bg-[var(--thread-bg)] p-1">
					<button
						type="button"
						onClick={() => setRecordMode("voice")}
						disabled={isRecorderControlsDisabled}
						className={cn(
							"rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
							recordMode === "voice"
								? "bg-[var(--thread-ink)] text-white"
								: "text-[var(--thread-muted)] hover:text-[var(--thread-ink)]",
							isRecorderControlsDisabled && "cursor-not-allowed opacity-55",
						)}
					>
						语音
					</button>
					<button
						type="button"
						onClick={() => {
							if (recorderState.isRecording) {
								voiceRecorderRef.current?.stopRecording();
							}
							setRecordMode("text");
						}}
						disabled={isRecorderControlsDisabled}
						className={cn(
							"rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
							recordMode === "text"
								? "bg-[var(--thread-ink)] text-white"
								: "text-[var(--thread-muted)] hover:text-[var(--thread-ink)]",
							isRecorderControlsDisabled && "cursor-not-allowed opacity-55",
						)}
					>
						文字输入
					</button>
				</div>

				{recordMode === "voice" ? (
					<>
						<div className={cn(isParsingText && "pointer-events-none opacity-70")}>
							<VoiceRecorder
								ref={voiceRecorderRef}
								onTranscript={handleTranscript}
								variant="thread"
								controlMode="external"
								showLiveTranscript={false}
								onStateChange={setRecorderState}
								gapContext={
									currentGap
										? {
												startTime: new Date(currentGap.startTime),
												endTime: new Date(currentGap.endTime),
											}
										: undefined
								}
							/>
						</div>

						{isCreating && (
							<p className="mono mt-3 text-center text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								<Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" />
								正在提交
							</p>
						)}
					</>
				) : (
					<div className="space-y-3">
						<textarea
							value={textInput}
							onChange={(event) => setTextInput(event.target.value)}
							onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
								if (event.nativeEvent.isComposing) {
									return;
								}
								if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
									event.preventDefault();
									if (!isParsingText) {
										void handleSubmitText();
									}
								}
							}}
							placeholder="例如：下午两点到四点写代码，四点半到五点开会"
							rows={4}
							disabled={isRecorderControlsDisabled}
							className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm text-[var(--thread-ink)] outline-none focus:border-black/25"
						/>
						<div className="flex items-center justify-between gap-3">
							<p className="text-xs text-[var(--thread-muted)]">
								支持自然语言，自动解析成时间块（Ctrl/Cmd + Enter）
							</p>
							<Button
								type="button"
								onClick={handleSubmitText}
								disabled={isRecorderControlsDisabled}
								className="bg-[var(--thread-ink)] hover:bg-[var(--thread-accent)]"
							>
								{isParsingText ? "解析中..." : "解析并保存"}
							</Button>
						</div>
					</div>
				)}
			</div>

			<TimeBlockEditDialog
				block={editingBlock}
				open={editingBlock !== null}
				submitting={isEditing}
				onOpenChange={(open) => {
					if (!open) {
						setEditingBlock(null);
					}
				}}
				onSubmit={handleSubmitEdit}
			/>

			<TimeBlockDetailDialog
				block={viewingBlock}
				open={viewingBlock !== null}
				onOpenChange={(open) => {
					if (!open) {
						setViewingBlock(null);
					}
				}}
				onEdit={(block) => {
					setViewingBlock(null);
					setEditingBlock(block);
				}}
				onDelete={handleDelete}
			/>
		</>
	);
}

export default function ThreadHomePage() {
	return <ThreadHomeContent />;
}
