"use client";

import { useThreadUI } from "@/components/thread/thread-ui-context";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { usePathname } from "next/navigation";

function formatRecorderDuration(totalSeconds: number): string {
	const safeSeconds = Math.max(0, totalSeconds);
	const minutes = Math.floor(safeSeconds / 60)
		.toString()
		.padStart(2, "0");
	const seconds = (safeSeconds % 60).toString().padStart(2, "0");
	return `${minutes}:${seconds}`;
}

function getHeaderCopy(pathname: string) {
	if (pathname.startsWith("/thread/stats")) {
		return {
			title: "洞察",
			subtitle: format(new Date(), "M月d日", { locale: zhCN }),
		};
	}

	if (pathname.startsWith("/thread/settings")) {
		return {
			title: "设置",
			subtitle: "偏好与账户",
		};
	}

	return {
		title: "今日",
		subtitle: format(new Date(), "M月d日 EEEE", { locale: zhCN }),
	};
}

export function ThreadHeader() {
	const pathname = usePathname();
	const { recorderState } = useThreadUI();
	const headerCopy = getHeaderCopy(pathname);
	const showRecordingState = pathname === "/thread";
	const recorderLabel = recorderState.isRecording
		? "● Recording"
		: recorderState.processingStage === "recognizing"
			? "● ASR"
			: recorderState.processingStage === "parsing"
				? "● AI Parsing"
				: recorderState.isProcessing
					? "● Processing"
					: "● Ready";

	return (
		<header className="pointer-events-none fixed inset-x-0 top-0 z-40 bg-gradient-to-b from-[var(--thread-bg)] via-[var(--thread-bg)] to-transparent px-6 pb-6 pt-8 lg:hidden">
			<div className="pointer-events-auto flex items-end justify-between">
				<div>
					<h1 className="text-[2rem] font-bold tracking-tight text-[var(--thread-ink)]">
						{headerCopy.title}
					</h1>
					<p className="mono mt-1 text-xs uppercase tracking-[0.2em] text-[var(--thread-muted)]">
						{headerCopy.subtitle}
					</p>
				</div>

				{showRecordingState && (
					<div className="text-right">
						<p
							className={`mono mb-1 text-[10px] font-bold uppercase tracking-[0.14em] ${
								recorderState.isRecording
									? "animate-pulse text-[var(--thread-accent)]"
									: recorderState.isProcessing
										? "text-[var(--thread-accent)]"
										: "text-[var(--thread-muted)]"
							}`}
						>
							{recorderLabel}
						</p>
						<p className="mono text-[2rem] font-bold tracking-tighter text-[var(--thread-ink)]">
							{formatRecorderDuration(recorderState.recordingDuration)}
						</p>
					</div>
				)}
			</div>
		</header>
	);
}
