"use client";

import type { VoiceRecorderRef, VoiceTranscriptResult } from "@/types";
import { cn } from "@/lib/utils";
import { Button } from "@community/ui/ui/button";
import { Loader2, Mic, Send, Square, X } from "lucide-react";
import Script from "next/script";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { toast } from "sonner";

const RECORDER_SCRIPTS = [
	"/recorder/src/recorder-core.js",
	"/recorder/src/engine/mp3.js",
	"/recorder/src/engine/mp3-engine.js",
	"/recorder/src/extensions/asr.aliyun.short.js",
];

const TOKEN_API = "/api/voice/token";
const MAX_DURATION_MS = 5 * 60 * 1000;

interface RecorderInstance {
	open: (success: () => void, fail: (msg: string) => void) => void;
	close?: () => void;
	start: () => void;
	stop: (success: (blob: Blob, duration: number) => void, fail: (msg: string) => void) => void;
}

interface AliyunAsrInstance {
	start: (success: () => void, fail: (msg: string) => void) => void;
	stop: (success: (text: string, abortMsg: string) => void, fail: (msg: string) => void) => void;
	input: (buffers: Int16Array[], sampleRate: number, offset: number) => void;
}

interface RecorderFactory {
	(options: Record<string, unknown>): RecorderInstance;
	ASR_Aliyun_Short: (options: Record<string, unknown>) => AliyunAsrInstance;
}

declare global {
	interface Window {
		Recorder?: RecorderFactory;
	}
}

interface VoiceRecorderProps {
	onTranscript: (data: VoiceTranscriptResult) => void | Promise<void>;
	gapContext?: { startTime: Date; endTime: Date };
	variant?: "default" | "thread";
	controlMode?: "internal" | "external";
	className?: string;
	onStateChange?: (state: {
		isProcessing: boolean;
		isRecording: boolean;
		recordingDuration: number;
		status: string;
		processingStage: "idle" | "recognizing" | "parsing";
		liveTranscript: string;
	}) => void;
}

type Stage = "idle" | "recording" | "review" | "submitting";

function formatDuration(s: number) {
	const m = Math.floor(s / 60)
		.toString()
		.padStart(2, "0");
	return `${m}:${(s % 60).toString().padStart(2, "0")}`;
}

export const VoiceRecorder = forwardRef<VoiceRecorderRef, VoiceRecorderProps>(
	function VoiceRecorder(
		{
			onTranscript,
			gapContext,
			variant = "default",
			controlMode = "internal",
			className,
			onStateChange,
		},
		ref,
	) {
		const isThreadVariant = variant === "thread";
		const usesInternalControl = controlMode === "internal";

		const [readyScriptSrcs, setReadyScriptSrcs] = useState<Set<string>>(() => new Set());
		const [stage, setStage] = useState<Stage>("idle");
		const [liveText, setLiveText] = useState("");
		const [finalText, setFinalText] = useState("");
		const [editText, setEditText] = useState("");
		const [duration, setDuration] = useState(0);

		const recorderRef = useRef<RecorderInstance | null>(null);
		const asrRef = useRef<AliyunAsrInstance | null>(null);
		const recorderOpenedRef = useRef(false);
		const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
		const startTimeRef = useRef<Date>(new Date());
		const gapContextRef = useRef(gapContext);
		const liveTranscriptRef = useRef<HTMLDivElement | null>(null);
		const [isLiveTranscriptPinned, setIsLiveTranscriptPinned] = useState(true);
		const [showJumpToLatest, setShowJumpToLatest] = useState(false);

		const scriptsReady = RECORDER_SCRIPTS.every((src) => readyScriptSrcs.has(src));

		const markScriptReady = useCallback((src: string) => {
			setReadyScriptSrcs((prev) => {
				if (prev.has(src)) {
					return prev;
				}
				const next = new Set(prev);
				next.add(src);
				return next;
			});
		}, []);

		// keep gapContext ref fresh
		useEffect(() => {
			gapContextRef.current = gapContext;
		}, [gapContext]);

		// If scripts are already present from a previous mount,
		// seed readiness immediately to avoid getting stuck in "加载中...".
		useEffect(() => {
			if (window.Recorder?.ASR_Aliyun_Short) {
				setReadyScriptSrcs(new Set(RECORDER_SCRIPTS));
			}
		}, []);

		// notify parent of state changes
		useEffect(() => {
			onStateChange?.({
				isProcessing: stage === "submitting",
				isRecording: stage === "recording",
				recordingDuration: duration,
				status: stage,
				processingStage:
					stage === "submitting"
						? "parsing"
						: stage === "recording"
							? "recognizing"
							: "idle",
				liveTranscript: liveText,
			});
		}, [stage, duration, liveText, onStateChange]);

		const stopTimer = useCallback(() => {
			if (timerRef.current) {
				clearInterval(timerRef.current);
				timerRef.current = null;
			}
		}, []);
		const scrollLiveTranscriptToBottom = useCallback(() => {
			const node = liveTranscriptRef.current;
			if (!node) {
				return;
			}
			node.scrollTop = node.scrollHeight;
		}, []);
		const handleLiveTranscriptScroll = useCallback(() => {
			const node = liveTranscriptRef.current;
			if (!node) {
				return;
			}

			const distanceToBottom = node.scrollHeight - node.scrollTop - node.clientHeight;
			const pinned = distanceToBottom <= 24;
			setIsLiveTranscriptPinned(pinned);
			setShowJumpToLatest(!pinned);
		}, []);
		const handleJumpToLatest = useCallback(() => {
			setIsLiveTranscriptPinned(true);
			setShowJumpToLatest(false);
			scrollLiveTranscriptToBottom();
		}, [scrollLiveTranscriptToBottom]);

		const startTimer = useCallback(() => {
			stopTimer();
			setDuration(0);
			timerRef.current = setInterval(() => {
				setDuration((d) => d + 1);
			}, 1000);
		}, [stopTimer]);

		const getRecorder = useCallback((): RecorderInstance => {
			if (recorderRef.current) return recorderRef.current;
			const Recorder = window.Recorder;
			if (!Recorder) throw new Error("Recorder.js 未加载");

			const instance = Recorder({
				type: "mp3",
				sampleRate: 16000,
				bitRate: 16,
				onProcess: (
					buffers: Int16Array[],
					_power: number,
					_dur: number,
					sampleRate: number,
					newBufferIdx: number,
				) => {
					asrRef.current?.input(buffers, sampleRate, newBufferIdx);
				},
			}) as RecorderInstance;
			recorderRef.current = instance;
			return instance;
		}, []);

		const startRecording = useCallback(
			async (gap?: { startTime: Date; endTime: Date }) => {
				if (stage === "recording") return;
				if (!scriptsReady) {
					toast.error("录音组件加载中，请稍候");
					return;
				}

				if (gap) gapContextRef.current = gap;

				try {
					setLiveText("");
					setFinalText("");
					setEditText("");

					// Check microphone permission status if supported
					if ("permissions" in navigator) {
						try {
							const permissionStatus = await navigator.permissions.query({
								name: "microphone" as PermissionName,
							});

							if (permissionStatus.state === "denied") {
								toast.error("麦克风权限已被拒绝，请在系统设置中允许访问");
								setStage("idle");
								return;
							}
						} catch (error) {
							// Permission API not supported, continue with recorder.open()
							console.log("[permission check] not supported, continuing");
						}
					}

					const recorder = getRecorder();
					if (!recorderOpenedRef.current) {
						await new Promise<void>((resolve, reject) => {
							recorder.open(
								() => {
									recorderOpenedRef.current = true;
									resolve();
								},
								(msg) => reject(new Error(msg)),
							);
						});
					}

					const Recorder = window.Recorder;
					if (!Recorder) {
						throw new Error("Recorder.js 未加载");
					}
					const asr = Recorder.ASR_Aliyun_Short({
						tokenApi: TOKEN_API,
						apiArgs: { lang: "普通话" },
						asrProcess: (text: string, nextDur: number, abortMsg = "") => {
							setLiveText(text);
							if (abortMsg) return false;
							return nextDur <= MAX_DURATION_MS;
						},
						log: (msg: string) =>
							process.env.NODE_ENV === "development" &&
							console.log("[aliyun-asr]", msg),
					}) as AliyunAsrInstance;

					await new Promise<void>((resolve, reject) => {
						asr.start(resolve, (msg) => reject(new Error(msg)));
					});

					asrRef.current = asr;
					startTimeRef.current = new Date();
					recorder.start();
					startTimer();
					setStage("recording");
				} catch (error) {
					const msg = error instanceof Error ? error.message : "录音启动失败";

					// Provide more helpful error messages for permission issues
					if (
						msg.includes("Permission") ||
						msg.includes("NotAllowedError") ||
						msg.includes("权限")
					) {
						toast.error("需要麦克风权限才能录音，请允许访问");
					} else {
						toast.error(msg);
					}

					setStage("idle");
				}
			},
			[stage, scriptsReady, getRecorder, startTimer],
		);

		const stopRecording = useCallback(() => {
			if (stage !== "recording") return;
			stopTimer();

			const recorder = recorderRef.current;
			const asr = asrRef.current;
			if (!recorder) {
				setStage("idle");
				return;
			}

			recorder.stop(
				(_blob) => {
					if (!asr) {
						setStage("review");
						return;
					}
					asr.stop(
						(text) => {
							asrRef.current = null;
							const result = text.trim() || liveText.trim();
							setFinalText(result);
							setEditText(result);
							setLiveText("");
							setStage("review");
						},
						(msg) => {
							asrRef.current = null;
							console.warn("[asr stop error]", msg);
							const result = liveText.trim();
							setFinalText(result);
							setEditText(result);
							setLiveText("");
							setStage("review");
						},
					);
				},
				(msg) => {
					toast.error(`停止录音失败: ${msg}`);
					setStage("idle");
				},
			);
		}, [stage, stopTimer, liveText]);

		const handleSend = useCallback(async () => {
			const text = editText.trim();
			if (!text) {
				toast.error("请先录音或输入内容");
				return;
			}
			setStage("submitting");
			try {
				await onTranscript({ transcript: text });
			} finally {
				setStage("idle");
				setEditText("");
				setFinalText("");
			}
		}, [editText, onTranscript]);

		const handleDiscard = useCallback(() => {
			setStage("idle");
			setEditText("");
			setFinalText("");
			setLiveText("");
		}, []);

		useImperativeHandle(
			ref,
			() => ({
				startRecording,
				stopRecording,
			}),
			[startRecording, stopRecording],
		);

		// cleanup on unmount
		useEffect(() => {
			return () => {
				stopTimer();
				recorderRef.current?.close?.();
			};
		}, [stopTimer]);

		useEffect(() => {
			if (stage !== "recording") {
				return;
			}

			setIsLiveTranscriptPinned(true);
			setShowJumpToLatest(false);
			const frame = window.requestAnimationFrame(() => {
				scrollLiveTranscriptToBottom();
			});
			return () => window.cancelAnimationFrame(frame);
		}, [stage, scrollLiveTranscriptToBottom]);

		useEffect(() => {
			if (stage !== "recording" || !isLiveTranscriptPinned) {
				return;
			}
			if (!liveText.trim()) {
				return;
			}

			const frame = window.requestAnimationFrame(() => {
				scrollLiveTranscriptToBottom();
			});
			return () => window.cancelAnimationFrame(frame);
		}, [stage, isLiveTranscriptPinned, liveText, scrollLiveTranscriptToBottom]);

		const isRecording = stage === "recording";
		const isReview = stage === "review";
		const isSubmitting = stage === "submitting";

		return (
			<div
				className={cn(
					"flex flex-col items-center gap-3",
					isThreadVariant && "gap-2",
					className,
				)}
			>
				{/* Recorder.js scripts */}
				{RECORDER_SCRIPTS.map((src) => (
					<Script
						key={src}
						src={src}
						strategy="afterInteractive"
						onReady={() => markScriptReady(src)}
					/>
				))}

				{/* Review / edit stage */}
				{isReview && (
					<div className="w-full space-y-2">
						<textarea
							className={cn(
								"w-full rounded-xl border border-black/10 bg-white/90 p-3 text-sm outline-none focus:ring-2 focus:ring-black/10",
								isThreadVariant && "text-[var(--thread-ink)]",
							)}
							rows={4}
							value={editText}
							onChange={(e) => setEditText(e.target.value)}
							placeholder="识别结果，可直接编辑..."
						/>
						<div className="flex gap-2">
							<Button
								variant="ghost"
								size="sm"
								className="flex-1"
								onClick={handleDiscard}
							>
								<X className="mr-1 h-4 w-4" />
								丢弃
							</Button>
							<Button
								size="sm"
								className="flex-1"
								onClick={handleSend}
								disabled={!editText.trim()}
							>
								<Send className="mr-1 h-4 w-4" />
								发送
							</Button>
						</div>
					</div>
				)}

				{/* Main record button */}
				{!isReview && (
					<>
						{usesInternalControl && (
							<Button
								variant={isRecording ? "destructive" : "default"}
								size="icon"
								className={cn(
									"h-16 w-16 rounded-full",
									isThreadVariant && "h-14 w-14",
								)}
								disabled={isSubmitting || !scriptsReady}
								onClick={isRecording ? stopRecording : () => startRecording()}
							>
								{isSubmitting ? (
									<Loader2 className="h-7 w-7 animate-spin" />
								) : isRecording ? (
									<Square className="h-7 w-7" />
								) : (
									<Mic className="h-7 w-7" />
								)}
							</Button>
						)}

						<p
							className={cn(
								"text-sm text-muted-foreground",
								isThreadVariant &&
									"mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]",
							)}
						>
							{isSubmitting
								? "AI 解析中..."
								: isRecording
									? `录音中 ${formatDuration(duration)}`
									: scriptsReady
										? usesInternalControl
											? "点击开始录音"
											: "使用底部录音键开始/结束"
										: "加载中..."}
						</p>

						{/* Live transcript */}
						{isRecording && (
							<div className="w-full rounded-xl border border-black/5 bg-white/80 p-3 text-left">
								<p className="mono text-[10px] uppercase tracking-[0.12em] text-[var(--thread-muted)]">
									实时转写
								</p>
								<div className="relative mt-1">
									<div
										ref={liveTranscriptRef}
										onScroll={handleLiveTranscriptScroll}
										className="max-h-24 overflow-y-auto pr-1 text-sm text-[var(--thread-ink)]"
									>
										{liveText || "等待语音输入..."}
									</div>
									{showJumpToLatest && (
										<button
											type="button"
											onClick={handleJumpToLatest}
											className="mono absolute bottom-1 right-1 rounded-full bg-[var(--thread-ink)] px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-white shadow-sm"
										>
											回到底部
										</button>
									)}
								</div>
							</div>
						)}
					</>
				)}
			</div>
		);
	},
);

VoiceRecorder.displayName = "VoiceRecorder";
