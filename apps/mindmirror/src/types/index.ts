export interface TimeBlock {
	id: string;
	userId: string;
	startTime: Date | string;
	endTime: Date | string | null;
	duration: number | null;
	audioUrl: string | null;
	transcript: string;
	title: string | null;
	activity: string;
	category: string | null;
	tags: string[];
	isGap: boolean;
	confidence: number | null;
	createdAt: Date | string;
	updatedAt: Date | string;
}

export interface Gap {
	startTime: Date | string;
	endTime: Date | string;
	duration: number;
}

export interface QuickNote {
	id: string;
	content: string;
	createdAt: Date | string;
}

export interface DailyReport {
	id: string;
	userId: string;
	date: Date | string;
	totalMinutes: number;
	workMinutes: number;
	breakMinutes: number;
	gapMinutes: number;
	summary: string;
	highlights: string[];
	suggestions: string[];
	createdAt: Date | string;
	updatedAt: Date | string;
}

export interface TranscriptionResult {
	success: boolean;
	transcript: string;
	parsed: Array<{
		startTime: string;
		endTime?: string;
		title?: string;
		activity: string;
		sourceText?: string;
		category?: string;
		tags?: string[];
	}>;
	quickNotes?: string[];
}

export interface VoiceTranscriptResult {
	transcript: string;
	audioUrl?: string;
}

export interface VoiceRecorderRef {
	startRecording: (gapContext?: { startTime: Date; endTime: Date }) => void;
	stopRecording: () => void;
}

export interface MirrorPreset {
	id: string;
	name: string;
	description: string;
	principles: string[];
	goals: string[];
}

export interface MirrorProfile {
	selectedPreset: string;
	principles: string[];
	goals: string[];
	updatedAt: string | Date | null;
}

export interface MirrorTimeDistributionItem {
	category: string;
	minutes: number;
	percentage: number;
}

export interface MirrorPrincipleAlignmentItem {
	principle: string;
	score: number;
	evidence: string;
	suggestion: string;
}

export interface MirrorDailyReport {
	id: string;
	userId: string;
	date: string | Date;
	sourceTranscriptCount: number;
	sourceTimeBlockCount: number;
	totalMinutes: number;
	summary: string;
	mirrorInsight: string;
	chatStarter: string;
	keyIssues: string[];
	suggestions: string[];
	timeDistribution: MirrorTimeDistributionItem[];
	principleAlignment: MirrorPrincipleAlignmentItem[];
	createdAt: string | Date;
	updatedAt: string | Date;
}

export interface MirrorChatMessage {
	id: string;
	role: "user" | "assistant" | string;
	content: string;
	createdAt: string | Date;
}
