"use client";

import { useThreadUI } from "@/components/thread/thread-ui-context";
import { toast } from "sonner";

type PrimaryIconState = "idle" | "recording" | "processing";

interface UseThreadPrimaryRecorderActionResult {
	iconState: PrimaryIconState;
	actionLabel: string;
	isDisabled: boolean;
	handlePrimaryAction: () => void;
}

function getPrimaryActionLabel(
	status: string,
	processingStage: "idle" | "recognizing" | "parsing",
): string {
	if (processingStage === "recognizing") {
		return "语音识别中...";
	}

	if (processingStage === "parsing") {
		return "AI 解析中...";
	}

	if (status === "review") {
		return "请先发送或丢弃当前识别内容";
	}

	return "开始录音";
}

export function useThreadPrimaryRecorderAction(): UseThreadPrimaryRecorderActionResult {
	const { recorderState, canPrimaryStart, triggerPrimaryStart, triggerPrimaryStop } =
		useThreadUI();
	const isRecording = recorderState.isRecording;
	const isProcessing = recorderState.isProcessing;
	const iconState: PrimaryIconState = isProcessing
		? "processing"
		: isRecording
			? "recording"
			: "idle";
	const actionLabel = isRecording
		? "结束录音"
		: getPrimaryActionLabel(recorderState.status, recorderState.processingStage);

	const handlePrimaryAction = () => {
		if (isRecording) {
			const stopped = triggerPrimaryStop();
			if (!stopped) {
				toast.info("录音组件未就绪，请稍候");
			}
			return;
		}

		if (isProcessing) {
			toast.info("正在处理内容，请稍候");
			return;
		}

		const startCheck = canPrimaryStart();
		if (!startCheck.ok) {
			toast.info(startCheck.reason ?? "暂时无法开始录音");
			return;
		}

		const startResult = triggerPrimaryStart();
		if (!startResult.ok) {
			toast.info(startResult.reason ?? "暂时无法开始录音");
		}
	};

	return {
		iconState,
		actionLabel,
		isDisabled: isProcessing,
		handlePrimaryAction,
	};
}
