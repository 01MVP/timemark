const VOICE_TRANSCRIPT_STATUSES = ["processing", "success", "failed"] as const;

type KnownVoiceTranscriptStatus = (typeof VOICE_TRANSCRIPT_STATUSES)[number];

export type VoiceTranscriptStatus = KnownVoiceTranscriptStatus | "unknown";

interface VoiceTranscriptQuickNoteInput {
	transcript: string;
	parsedJson: unknown;
	parsedCount: number;
}

interface VoiceTranscriptProcessingContext {
	recordingStartTime?: string;
	timezoneOffset?: number;
	gapStartTime?: string;
	gapEndTime?: string;
}

interface VoiceTranscriptParseResult {
	timeBlocks: Array<{
		startTime: string;
		endTime: string;
		title?: string;
		activity: string;
		sourceText?: string;
		category?: string;
		tags?: string[];
	}>;
	quickNotes?: string[];
}

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function normalizeQuickNotes(value: unknown): string[] {
	if (!Array.isArray(value)) {
		return [];
	}

	const normalized = value
		.filter((note): note is string => typeof note === "string")
		.map((note) => note.trim())
		.filter((note) => note.length > 0);

	return Array.from(new Set(normalized));
}

export function getVoiceTranscriptStatus(parsedJson: unknown): VoiceTranscriptStatus {
	if (!isObject(parsedJson)) {
		return "unknown";
	}

	const status = parsedJson.status;
	if (typeof status !== "string") {
		return "unknown";
	}

	return VOICE_TRANSCRIPT_STATUSES.includes(status as KnownVoiceTranscriptStatus)
		? (status as KnownVoiceTranscriptStatus)
		: "unknown";
}

export function extractVoiceTranscriptQuickNotes({
	transcript,
	parsedJson,
	parsedCount,
}: VoiceTranscriptQuickNoteInput): string[] {
	if (isObject(parsedJson)) {
		const parsedNotes = normalizeQuickNotes(parsedJson.quickNotes);
		if (parsedNotes.length > 0) {
			return parsedNotes;
		}
	}

	if (getVoiceTranscriptStatus(parsedJson) === "processing") {
		return [];
	}

	if (parsedCount === 0) {
		const fallback = transcript.trim();
		if (fallback.length > 0) {
			return [fallback];
		}
	}

	return [];
}

export function buildVoiceTranscriptProcessingPayload(
	context: VoiceTranscriptProcessingContext,
): Record<string, unknown> {
	const payload: Record<string, unknown> = {
		status: "processing",
		submittedAt: new Date().toISOString(),
	};

	const normalizedContext: VoiceTranscriptProcessingContext = {
		recordingStartTime: context.recordingStartTime,
		timezoneOffset: context.timezoneOffset,
		gapStartTime: context.gapStartTime,
		gapEndTime: context.gapEndTime,
	};

	const hasContext = Object.values(normalizedContext).some((value) => value !== undefined);
	if (hasContext) {
		payload.context = normalizedContext;
	}

	return payload;
}

export function buildVoiceTranscriptSuccessPayload(
	result: VoiceTranscriptParseResult,
): Record<string, unknown> {
	return {
		status: "success",
		parsedAt: new Date().toISOString(),
		timeBlocks: result.timeBlocks,
		quickNotes: result.quickNotes ?? [],
	};
}

export function buildVoiceTranscriptFailurePayload(errorMessage: string): Record<string, unknown> {
	return {
		status: "failed",
		failedAt: new Date().toISOString(),
		errorMessage,
	};
}
