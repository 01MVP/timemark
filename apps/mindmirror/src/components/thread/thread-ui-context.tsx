"use client";

import {
	createContext,
	useContext,
	useMemo,
	useRef,
	useState,
	useCallback,
	type PropsWithChildren,
	type MutableRefObject,
} from "react";

export interface ThreadRecorderState {
	isProcessing: boolean;
	isRecording: boolean;
	recordingDuration: number;
	status: string;
	processingStage: "idle" | "recognizing" | "parsing";
	liveTranscript: string;
}

export interface ThreadPrimaryStartCheck {
	ok: boolean;
	reason?: string;
}

export interface ThreadPrimaryRecorderCommands {
	startFromPrimary: () => void;
	stopFromPrimary: () => void;
	canPrimaryStart: () => ThreadPrimaryStartCheck;
}

interface ThreadUIContextValue {
	isRecorderOpen: boolean;
	openRecorder: () => void;
	closeRecorder: () => void;
	toggleRecorder: () => void;
	onRecorderOpenedRef: MutableRefObject<(() => void) | null>;
	recorderState: ThreadRecorderState;
	setRecorderState: (state: ThreadRecorderState) => void;
	setPrimaryRecorderCommands: (commands: ThreadPrimaryRecorderCommands | null) => void;
	canPrimaryStart: () => ThreadPrimaryStartCheck;
	triggerPrimaryStart: () => ThreadPrimaryStartCheck;
	triggerPrimaryStop: () => boolean;
}

const DEFAULT_RECORDER_STATE: ThreadRecorderState = {
	isProcessing: false,
	isRecording: false,
	recordingDuration: 0,
	status: "idle",
	processingStage: "idle",
	liveTranscript: "",
};

const ThreadUIContext = createContext<ThreadUIContextValue | null>(null);

export function ThreadUIProvider({ children }: PropsWithChildren) {
	const [isRecorderOpen, setIsRecorderOpen] = useState(false);
	const onRecorderOpenedRef = useRef<(() => void) | null>(null);
	const [recorderState, setRecorderState] = useState<ThreadRecorderState>(DEFAULT_RECORDER_STATE);
	const [primaryRecorderCommands, setPrimaryRecorderCommandsState] =
		useState<ThreadPrimaryRecorderCommands | null>(null);

	const notifyRecorderOpened = useCallback(() => {
		const callback = onRecorderOpenedRef.current;
		if (callback) {
			window.requestAnimationFrame(() => callback());
		}
	}, []);
	const openRecorder = useCallback(
		() =>
			setIsRecorderOpen((prev) => {
				if (!prev) {
					notifyRecorderOpened();
				}
				return true;
			}),
		[notifyRecorderOpened],
	);
	const closeRecorder = useCallback(() => setIsRecorderOpen(false), []);
	const toggleRecorder = useCallback(
		() =>
			setIsRecorderOpen((prev) => {
				const next = !prev;
				if (next) {
					notifyRecorderOpened();
				}
				return next;
			}),
		[notifyRecorderOpened],
	);
	const setPrimaryRecorderCommands = useCallback(
		(commands: ThreadPrimaryRecorderCommands | null) => {
			setPrimaryRecorderCommandsState(commands);
		},
		[],
	);
	const canPrimaryStart = useCallback<() => ThreadPrimaryStartCheck>(() => {
		if (!primaryRecorderCommands) {
			return { ok: false, reason: "请先回到今日轨迹页再开始录音" };
		}

		return primaryRecorderCommands.canPrimaryStart();
	}, [primaryRecorderCommands]);
	const triggerPrimaryStart = useCallback<() => ThreadPrimaryStartCheck>(() => {
		if (!primaryRecorderCommands) {
			return { ok: false, reason: "请先回到今日轨迹页再开始录音" };
		}

		const checkResult = primaryRecorderCommands.canPrimaryStart();
		if (!checkResult.ok) {
			return checkResult;
		}

		primaryRecorderCommands.startFromPrimary();
		return { ok: true };
	}, [primaryRecorderCommands]);
	const triggerPrimaryStop = useCallback(() => {
		if (!primaryRecorderCommands) {
			return false;
		}

		primaryRecorderCommands.stopFromPrimary();
		return true;
	}, [primaryRecorderCommands]);

	const value = useMemo<ThreadUIContextValue>(
		() => ({
			isRecorderOpen,
			openRecorder,
			closeRecorder,
			toggleRecorder,
			onRecorderOpenedRef,
			recorderState,
			setRecorderState,
			setPrimaryRecorderCommands,
			canPrimaryStart,
			triggerPrimaryStart,
			triggerPrimaryStop,
		}),
		[
			isRecorderOpen,
			openRecorder,
			closeRecorder,
			toggleRecorder,
			recorderState,
			setPrimaryRecorderCommands,
			canPrimaryStart,
			triggerPrimaryStart,
			triggerPrimaryStop,
		],
	);

	return <ThreadUIContext.Provider value={value}>{children}</ThreadUIContext.Provider>;
}

export function useThreadUI() {
	const context = useContext(ThreadUIContext);
	if (!context) {
		throw new Error("useThreadUI must be used within ThreadUIProvider");
	}
	return context;
}
