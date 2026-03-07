"use client";

import type { VoiceRecorderRef, VoiceTranscriptResult } from "@/types";
import { cn } from "@/lib/utils";
import { Button } from "@community/ui/ui/button";
import { Loader2, Mic, Square } from "lucide-react";
import Script from "next/script";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { toast } from "sonner";

const BASE_RECORDER_SCRIPTS = [
	"/recorder/src/recorder-core.js",
	"/recorder/src/engine/mp3.js",
	"/recorder/src/engine/mp3-engine.js",
];
const STREAMING_ASR_EXTENSION_SCRIPT = "/recorder/src/extensions/asr.aliyun.short.js";
const RECORDER_SCRIPTS = [...BASE_RECORDER_SCRIPTS, STREAMING_ASR_EXTENSION_SCRIPT];

const TOKEN_API = "/api/voice/token";
const MAX_DURATION_MS = 5 * 60 * 1000;
const AUDIO_TRANSCRIBE_API = "/api/voice/transcribe-audio";

type RecognizerMode = "batch" | "streaming";

function resolveRecognizerMode(): RecognizerMode {
	return process.env.NEXT_PUBLIC_VOICE_RECOGNITION_MODE === "streaming" ? "streaming" : "batch";
}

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
	ASR_Aliyun_Short?: (options: Record<string, unknown>) => AliyunAsrInstance;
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
	showLiveTranscript?: boolean;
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

type Stage = "idle" | "recording" | "submitting";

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
			gapContext: _gapContext,
			variant = "default",
			controlMode = "internal",
			showLiveTranscript = true,
			className,
			onStateChange,
		},
		ref,
	) {
		const isThreadVariant = variant === "thread";
		const usesInternalControl = controlMode === "internal";
		const recognizerMode = resolveRecognizerMode();
		const useStreamingAsr = recognizerMode === "streaming";
		const requiredScriptSrcs = useStreamingAsr ? RECORDER_SCRIPTS : BASE_RECORDER_SCRIPTS;

		const [readyScriptSrcs, setReadyScriptSrcs] = useState<Set<string>>(() => new Set());
		const [stage, setStage] = useState<Stage>("idle");
		const [liveText, setLiveText] = useState("");
		const [duration, setDuration] = useState(0);

		const recorderRef = useRef<RecorderInstance | null>(null);
		const asrRef = useRef<AliyunAsrInstance | null>(null);
		const recorderOpenedRef = useRef(false);
		const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
		const liveTranscriptRef = useRef<HTMLDivElement | null>(null);
		const [isLiveTranscriptPinned, setIsLiveTranscriptPinned] = useState(true);
		const [showJumpToLatest, setShowJumpToLatest] = useState(false);

		const scriptsReady = requiredScriptSrcs.every((src) => readyScriptSrcs.has(src));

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

		// If scripts are already present from a previous mount,
		// seed readiness immediately to avoid getting stuck in "加载中...".
		useEffect(() => {
			if (!window.Recorder) {
				return;
			}

			const nextReadyScriptSrcs = new Set(BASE_RECORDER_SCRIPTS);
			if (window.Recorder.ASR_Aliyun_Short) {
				nextReadyScriptSrcs.add(STREAMING_ASR_EXTENSION_SCRIPT);
			}

			setReadyScriptSrcs(nextReadyScriptSrcs);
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
						: stage === "recording" && useStreamingAsr
							? "recognizing"
							: "idle",
				liveTranscript: liveText,
			});
		}, [stage, duration, liveText, onStateChange, useStreamingAsr]);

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
			async (_gap?: { startTime: Date; endTime: Date }) => {
				if (stage === "recording") return;
				if (!scriptsReady) {
					toast.error("录音组件加载中，请稍候");
					return;
				}

				try {
					setLiveText("");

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
					if (useStreamingAsr) {
						if (!Recorder.ASR_Aliyun_Short) {
							throw new Error("实时 ASR 扩展未加载");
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
					} else {
						asrRef.current = null;
					}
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
			[stage, scriptsReady, getRecorder, startTimer, useStreamingAsr],
		);

		const transcribeAudioBlob = useCallback(
			async (audioBlob: Blob) => {
				if (audioBlob.size === 0) {
					toast.error("录音内容为空，请重试");
					setStage("idle");
					setLiveText("");
					return;
				}

				setStage("submitting");
				try {
					const formData = new FormData();
					formData.append("audio", audioBlob, `timemark-${Date.now()}.mp3`);

					const response = await fetch(AUDIO_TRANSCRIBE_API, {
						method: "POST",
						body: formData,
					});
					if (!response.ok) {
						let errorMessage = "语音识别失败";
						try {
							const payload = (await response.json()) as { error?: string };
							if (payload.error) {
								errorMessage = payload.error;
							}
						} catch {}
						throw new Error(errorMessage);
					}

					const payload = (await response.json()) as {
						transcript?: string;
					};
					const transcript = payload.transcript?.trim() || "";
					if (!transcript) {
						throw new Error("未识别到可解析内容，请重试");
					}

					await onTranscript({ transcript });
				} catch (error) {
					const message = error instanceof Error ? error.message : "语音识别失败";
					toast.error(message);
				} finally {
					setStage("idle");
					setLiveText("");
				}
			},
			[onTranscript],
		);

		const submitTranscript = useCallback(
			async (rawText: string) => {
				const transcript = rawText.trim();
				if (!transcript) {
					toast.error("未识别到可解析内容，请重试");
					setStage("idle");
					setLiveText("");
					return;
				}

				setStage("submitting");
				try {
					await onTranscript({ transcript });
				} finally {
					setStage("idle");
					setLiveText("");
				}
			},
			[onTranscript],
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
				(blob) => {
					if (!useStreamingAsr) {
						void transcribeAudioBlob(blob);
						return;
					}

					if (!asr) {
						void submitTranscript(liveText.trim());
						return;
					}

					asr.stop(
						(text) => {
							asrRef.current = null;
							const result = text.trim() || liveText.trim();
							void submitTranscript(result);
						},
						(msg) => {
							asrRef.current = null;
							console.warn("[asr stop error]", msg);
							const result = liveText.trim();
							void submitTranscript(result);
						},
					);
				},
				(msg) => {
					toast.error(`停止录音失败: ${msg}`);
					setStage("idle");
				},
			);
		}, [stage, stopTimer, liveText, submitTranscript, transcribeAudioBlob, useStreamingAsr]);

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
			if (stage !== "recording" || !useStreamingAsr) {
				return;
			}

			setIsLiveTranscriptPinned(true);
			setShowJumpToLatest(false);
			const frame = window.requestAnimationFrame(() => {
				scrollLiveTranscriptToBottom();
			});
			return () => window.cancelAnimationFrame(frame);
		}, [stage, scrollLiveTranscriptToBottom, useStreamingAsr]);

		useEffect(() => {
			if (stage !== "recording" || !isLiveTranscriptPinned || !useStreamingAsr) {
				return;
			}
			if (!liveText.trim()) {
				return;
			}

			const frame = window.requestAnimationFrame(() => {
				scrollLiveTranscriptToBottom();
			});
			return () => window.cancelAnimationFrame(frame);
		}, [
			stage,
			isLiveTranscriptPinned,
			liveText,
			scrollLiveTranscriptToBottom,
			useStreamingAsr,
		]);

		const isRecording = stage === "recording";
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

				{/* Main record button */}
				<>
					{usesInternalControl && (
						<Button
							variant={isRecording ? "destructive" : "default"}
							size="icon"
							className={cn("h-16 w-16 rounded-full", isThreadVariant && "h-14 w-14")}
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
							? useStreamingAsr
								? "提交中..."
								: "识别并提交中..."
							: isRecording
								? `录音中 ${formatDuration(duration)}`
								: scriptsReady
									? usesInternalControl
										? "点击开始录音"
										: "使用底部录音键开始/结束"
									: "加载中..."}
					</p>
					{process.env.NODE_ENV === "development" && (
						<p className="mono text-[10px] uppercase tracking-[0.12em] text-[var(--thread-muted)]">
							开发模式：{useStreamingAsr ? "实时 ASR" : "录音文件 ASR"}
						</p>
					)}

					{/* Live transcript */}
					{isRecording && showLiveTranscript && useStreamingAsr && (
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
			</div>
		);
	},
);

VoiceRecorder.displayName = "VoiceRecorder";
