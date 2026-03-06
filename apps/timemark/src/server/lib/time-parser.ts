import { generateObject } from "@community/lib-server/ai";
import { z } from "zod";

const LUBISHEV_CATEGORIES = [
	"工作",
	"学习",
	"睡眠",
	"饮食",
	"运动",
	"娱乐",
	"社交",
	"通勤",
	"家务",
	"个人",
	"思考",
	"陪伴",
	"购物",
	"医疗",
	"其他",
] as const;

const TimeBlockSchema = z.object({
	startTime: z.string().describe("Start time in local format: YYYY-MM-DDTHH:mm:ss"),
	endTime: z.string().describe("End time in local format: YYYY-MM-DDTHH:mm:ss"),
	title: z.string().optional().describe("Short title, maximum 10 Chinese characters"),
	activity: z.string().describe("Activity description"),
	sourceText: z
		.string()
		.optional()
		.describe(
			"Original transcript segment for this block, should only contain content of this time range",
		),
	category: z.string().describe("Category"),
	tags: z.array(z.string()).optional().describe("0-5 tags"),
});

const ParsedTimeResultSchema = z.object({
	timeBlocks: z.array(TimeBlockSchema),
	quickNotes: z.array(z.string()).optional(),
});

const LOCAL_DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/;
const DEFAULT_FALLBACK_TIMEZONE_OFFSET = -480;
const LOW_SIGNAL_ACTIVITY_PATTERN =
	/^(?:啊+|嗯+|呃+|额+|唔+|哦+|噢+|欸+|诶+|哈+|呵+|那个|这个|就是|然后|所以|好的|好吧|行吧|没了|就这样)$/;

interface ParsedTimeBlock {
	startTime: string;
	endTime: string;
	title?: string;
	activity: string;
	sourceText?: string;
	category?: string;
	tags?: string[];
}

interface GapContext {
	startTime: Date;
	endTime: Date;
}

interface TextWrappedObject {
	text: string;
}

interface ParsedTimeResult {
	timeBlocks: ParsedTimeBlock[];
	quickNotes: string[];
}

let aiParserUnavailable = false;

function getTimeParserTimeoutMs() {
	const parsed = Number.parseInt(process.env.TIME_PARSER_TIMEOUT_MS ?? "45000", 10);
	if (!Number.isFinite(parsed)) {
		return 45000;
	}
	return Math.min(Math.max(parsed, 5000), 120000);
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
	return await new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => {
			reject(new Error(`${label} timeout after ${timeoutMs}ms`));
		}, timeoutMs);

		promise
			.then((value) => {
				clearTimeout(timer);
				resolve(value);
			})
			.catch((error: unknown) => {
				clearTimeout(timer);
				reject(error);
			});
	});
}

function shouldUseAiParser(): boolean {
	if (aiParserUnavailable) {
		return false;
	}

	if (process.env.TIME_PARSER_DISABLE_AI === "true") {
		return false;
	}

	const apiKey =
		process.env.AI_API_KEY ?? process.env.ARK_API_KEY ?? process.env.OPENAI_API_KEY ?? "";
	return apiKey.trim().length > 0;
}

function convertLocalTimeToUTC(localTimeStr: string, timezoneOffset: number): string {
	const parsedAsUTC = new Date(`${localTimeStr}Z`);
	const utcTime = new Date(parsedAsUTC.getTime() + timezoneOffset * 60000);
	return utcTime.toISOString();
}

function isTextWrappedObject(value: unknown): value is TextWrappedObject {
	if (typeof value !== "object" || value === null) {
		return false;
	}

	const candidate = value as Record<string, unknown>;
	return typeof candidate.text === "string";
}

function normalizeCategory(category?: string): string {
	if (!category) {
		return "其他";
	}

	return LUBISHEV_CATEGORIES.includes(category as (typeof LUBISHEV_CATEGORIES)[number])
		? category
		: "其他";
}

function normalizeTags(tags?: string[]): string[] {
	if (!tags || tags.length === 0) {
		return [];
	}

	const normalized = tags
		.map((tag) => tag.trim())
		.filter((tag) => tag.length > 0)
		.slice(0, 5);
	return Array.from(new Set(normalized));
}

function normalizeTitle(title?: string): string | undefined {
	if (!title) {
		return undefined;
	}

	const trimmed = title.trim();
	if (!trimmed) {
		return undefined;
	}

	return Array.from(trimmed).slice(0, 10).join("");
}

function normalizeSourceText(sourceText: string | undefined, activity: string) {
	const candidate = sourceText?.trim();
	if (!candidate || !isMeaningfulActivity(candidate)) {
		return activity;
	}
	return candidate;
}

function isMeaningfulActivity(text: string): boolean {
	const normalized = text.replace(/[，。！？,.!?、\s]/g, "").trim();
	if (normalized.length < 2) {
		return false;
	}
	return !LOW_SIGNAL_ACTIVITY_PATTERN.test(normalized);
}

function parseLocalDateTime(value: string): Date | null {
	const match = value.match(LOCAL_DATETIME_PATTERN);
	if (!match) {
		return null;
	}

	const year = Number.parseInt(match[1], 10);
	const month = Number.parseInt(match[2], 10);
	const day = Number.parseInt(match[3], 10);
	const hour = Number.parseInt(match[4], 10);
	const minute = Number.parseInt(match[5], 10);
	const second = Number.parseInt(match[6], 10);

	const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
	if (Number.isNaN(date.getTime())) {
		return null;
	}

	if (
		date.getUTCFullYear() !== year ||
		date.getUTCMonth() !== month - 1 ||
		date.getUTCDate() !== day ||
		date.getUTCHours() !== hour ||
		date.getUTCMinutes() !== minute ||
		date.getUTCSeconds() !== second
	) {
		return null;
	}

	return date;
}

function toRangeBlock(
	block: z.infer<typeof TimeBlockSchema>,
	timezoneOffset: number,
): ParsedTimeBlock | null {
	const activity = block.activity.trim();
	if (!isMeaningfulActivity(activity)) {
		return null;
	}

	if (!parseLocalDateTime(block.startTime) || !parseLocalDateTime(block.endTime)) {
		return null;
	}

	const startUtc = convertLocalTimeToUTC(block.startTime, timezoneOffset);
	const endUtc = convertLocalTimeToUTC(block.endTime, timezoneOffset);

	const start = new Date(startUtc);
	const end = new Date(endUtc);
	if (end <= start) {
		return null;
	}

	return {
		startTime: start.toISOString(),
		endTime: end.toISOString(),
		title: normalizeTitle(block.title),
		activity,
		sourceText: normalizeSourceText(block.sourceText, activity),
		category: normalizeCategory(block.category),
		tags: normalizeTags(block.tags),
	};
}

function compactText(value: string): string {
	return value.replace(/\s+/g, " ").trim();
}

function buildFallbackQuickNotes(transcript: string, forceIncludeTranscript = false): string[] {
	if (forceIncludeTranscript) {
		return transcript ? [transcript] : [];
	}
	return isMeaningfulActivity(transcript) ? [transcript] : [];
}

function normalizeQuickNotes(notes?: string[]): string[] {
	if (!notes || notes.length === 0) {
		return [];
	}

	const normalized = notes
		.map((note) => compactText(note))
		.filter((note) => note.length >= 2)
		.slice(0, 8);

	return Array.from(new Set(normalized));
}

function normalizeBlockSourceTexts(
	blocks: ParsedTimeBlock[],
	fullTranscript: string,
): ParsedTimeBlock[] {
	if (blocks.length === 0) {
		return [];
	}

	const compactTranscript = compactText(fullTranscript);
	const compactSourceSet = new Set(
		blocks.map((block) => compactText(block.sourceText || block.activity)),
	);
	const allBlocksShareSameSource = compactSourceSet.size === 1;

	return blocks.map((block) => {
		let sourceText = compactText(block.sourceText || block.activity);
		if (blocks.length > 1 && (sourceText === compactTranscript || allBlocksShareSameSource)) {
			sourceText = block.activity;
		}

		return {
			...block,
			sourceText,
		};
	});
}

export async function parseTimeFromText(
	text: string,
	recordingTime: Date = new Date(),
	timezoneOffset = DEFAULT_FALLBACK_TIMEZONE_OFFSET,
	gapContext?: GapContext,
): Promise<ParsedTimeResult> {
	const transcript = compactText(text);
	if (!transcript) {
		return { timeBlocks: [], quickNotes: [] };
	}

	if (!shouldUseAiParser()) {
		console.warn("[Time Parser] AI parser not available, skip parsing");
		return {
			timeBlocks: [],
			quickNotes: buildFallbackQuickNotes(transcript),
		};
	}

	const userLocalTime = new Date(recordingTime.getTime() - timezoneOffset * 60000);
	const dateStr = userLocalTime.toISOString().split("T")[0];
	const yesterdayStr = new Date(userLocalTime.getTime() - 86400000).toISOString().split("T")[0];
	const tomorrowStr = new Date(userLocalTime.getTime() + 86400000).toISOString().split("T")[0];
	const recordingHour = String(userLocalTime.getUTCHours()).padStart(2, "0");
	const recordingMinute = String(userLocalTime.getUTCMinutes()).padStart(2, "0");

	const gapContextMessage = gapContext
		? `\n- 补录上下文：如果语音没有给出明确时间，请优先使用 ${new Date(gapContext.startTime.getTime() - timezoneOffset * 60000).toISOString().slice(0, 19)} 到 ${new Date(gapContext.endTime.getTime() - timezoneOffset * 60000).toISOString().slice(0, 19)} 作为时间范围。`
		: "";

	const prompt = `
你是时间记录解析助手。请把语音内容转换为 JSON。

上下文：
- 昨天：${yesterdayStr}，今天：${dateStr}，明天：${tomorrowStr}
- 录音时间：${recordingHour}:${recordingMinute}
- 如果用户说"昨天"，使用 ${yesterdayStr}；说"今天"或未指定日期，使用 ${dateStr}${gapContextMessage}
- 语音内容："${transcript}"

输出要求：
1. 只输出 JSON 对象，不要 markdown。
2. JSON 结构必须为：{ "timeBlocks": [...], "quickNotes": [...] }。
3. 每个 timeBlock 都必须包含：
   - startTime: YYYY-MM-DDTHH:mm:ss（本地时间）
   - endTime: YYYY-MM-DDTHH:mm:ss（本地时间）
   - title: 可选，简短标题（最多10个汉字）
   - activity: 仅该时间段对应的活动内容，不能复制整段语音
   - sourceText: 原文中对应这个时间段的句子片段
   - category: 必填，必须从以下分类中选一个：${LUBISHEV_CATEGORIES.join("、")}，不能为空或使用其他值
   - tags: 可选，0-5 个关键词
4. 无法归入时间段的信息，放到 quickNotes 中（短句数组）。
5. 如果语音中没有可确定的完整时间段，返回 { "timeBlocks": [], "quickNotes": ["..."] }。
6. 可以返回 0 条、1 条或多条时间段。
`;

	try {
		const result = await withTimeout(
			generateObject(prompt, {
				schema: ParsedTimeResultSchema,
			}),
			getTimeParserTimeoutMs(),
			"time-parser",
		);

		if (result.object == null) {
			return {
				timeBlocks: [],
				quickNotes: buildFallbackQuickNotes(transcript),
			};
		}

		let objectToParse: unknown = result.object;
		if (isTextWrappedObject(result.object)) {
			const cleanedText = result.object.text
				.replace(/^```json\s*\n?/i, "")
				.replace(/\n?```\s*$/i, "")
				.trim();
			if (cleanedText.length === 0) {
				return {
					timeBlocks: [],
					quickNotes: buildFallbackQuickNotes(transcript),
				};
			}
			objectToParse = JSON.parse(cleanedText);
		}

		const parsedResult = ParsedTimeResultSchema.safeParse(objectToParse);
		if (!parsedResult.success) {
			console.warn("[Time Parser] Schema validation failed", parsedResult.error);
			return {
				timeBlocks: [],
				quickNotes: buildFallbackQuickNotes(transcript),
			};
		}

		const validRanges = normalizeBlockSourceTexts(
			parsedResult.data.timeBlocks
				.map((block) => toRangeBlock(block, timezoneOffset))
				.filter((block): block is ParsedTimeBlock => block !== null),
			transcript,
		);

		let quickNotes = normalizeQuickNotes(parsedResult.data.quickNotes);
		if (validRanges.length === 0 && quickNotes.length === 0) {
			quickNotes = buildFallbackQuickNotes(transcript);
		}

		return {
			timeBlocks: validRanges,
			quickNotes,
		};
	} catch (error) {
		console.error("AI parsing error:", error);
		const isTimeoutError =
			error instanceof Error && error.message.toLowerCase().includes("timeout");
		if (error && typeof error === "object") {
			const typedError = error as { statusCode?: number; url?: string };
			if (typedError.statusCode === 404 && typedError.url?.includes("/responses")) {
				aiParserUnavailable = true;
				console.warn(
					"[Time Parser] Responses API unsupported by current base URL, disabling AI parser for this process",
				);
			}
		}
		return {
			timeBlocks: [],
			quickNotes: buildFallbackQuickNotes(transcript, isTimeoutError),
		};
	}
}

export function detectGaps(
	timeBlocks: Array<{ startTime: Date; endTime: Date | null }>,
	dayStart: Date,
	dayEnd: Date,
) {
	const clippedRanges = timeBlocks
		.filter((block): block is { startTime: Date; endTime: Date } => block.endTime !== null)
		.map((block) => ({
			startTime: block.startTime > dayStart ? block.startTime : dayStart,
			endTime: block.endTime < dayEnd ? block.endTime : dayEnd,
		}))
		.filter((block) => block.endTime > block.startTime)
		.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

	const gaps: Array<{ startTime: Date; endTime: Date; duration: number }> = [];
	const minGapMinutes = 20;
	let cursor = dayStart;

	for (const range of clippedRanges) {
		if (range.startTime > cursor) {
			const gapMinutes = (range.startTime.getTime() - cursor.getTime()) / (1000 * 60);
			if (gapMinutes >= minGapMinutes) {
				gaps.push({
					startTime: cursor,
					endTime: range.startTime,
					duration: Math.floor(gapMinutes),
				});
			}
		}

		if (range.endTime > cursor) {
			cursor = range.endTime;
		}
	}

	if (dayEnd > cursor) {
		const gapMinutes = (dayEnd.getTime() - cursor.getTime()) / (1000 * 60);
		if (gapMinutes >= minGapMinutes) {
			gaps.push({
				startTime: cursor,
				endTime: dayEnd,
				duration: Math.floor(gapMinutes),
			});
		}
	}

	return gaps;
}
