import { Hono } from "hono";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/client";
import { z } from "zod";
import { transcribeAudioFile } from "../lib/asr-client";
import { parseTimeFromText } from "../lib/time-parser";
import {
	buildVoiceTranscriptFailurePayload,
	buildVoiceTranscriptProcessingPayload,
	buildVoiceTranscriptSuccessPayload,
} from "../lib/voice-transcript";
import { requireAuth } from "../middleware/auth";

const DEFAULT_TIMEZONE_OFFSET = -480;
const MAX_AUDIO_SIZE_BYTES = 25 * 1024 * 1024;

const ParseTextSchema = z.object({
	text: z.string().min(1).max(2000),
	recordingStartTime: z.string().datetime().optional(),
	timezoneOffset: z.number().int().optional(),
	gapStartTime: z.string().datetime().optional(),
	gapEndTime: z.string().datetime().optional(),
	audioUrl: z.string().min(1).optional(),
});

interface ParseContext {
	recordingStartTime: Date;
	timezoneOffset: number;
	gapContext?: {
		startTime: Date;
		endTime: Date;
	};
}

interface SubmittedTranscriptPayload {
	transcriptId: string;
	userId: string;
	transcript: string;
	audioUrl?: string;
	parseContext: ParseContext;
}

function resolveParseContext(data: z.infer<typeof ParseTextSchema>): ParseContext {
	const timezoneOffset = data.timezoneOffset ?? DEFAULT_TIMEZONE_OFFSET;
	const recordingStartTime = data.recordingStartTime
		? new Date(data.recordingStartTime)
		: new Date();
	const gapContext =
		data.gapStartTime && data.gapEndTime
			? {
					startTime: new Date(data.gapStartTime),
					endTime: new Date(data.gapEndTime),
				}
			: undefined;

	return {
		recordingStartTime,
		timezoneOffset,
		gapContext,
	};
}

function normalizeParsedTimeBlockPayload(
	parsedBlock: {
		startTime: string;
		endTime: string;
		title?: string;
		activity: string;
		sourceText?: string;
		category?: string;
		tags?: string[];
	},
	fallbackTranscript: string,
	audioUrl?: string,
) {
	const startTime = new Date(parsedBlock.startTime);
	const endTime = new Date(parsedBlock.endTime);
	if (
		Number.isNaN(startTime.getTime()) ||
		Number.isNaN(endTime.getTime()) ||
		endTime <= startTime
	) {
		return null;
	}

	const transcript = (
		parsedBlock.sourceText ||
		parsedBlock.activity ||
		fallbackTranscript
	).trim();
	const duration = Math.floor((endTime.getTime() - startTime.getTime()) / (1000 * 60));

	if (!transcript || duration <= 0) {
		return null;
	}

	return {
		startTime,
		endTime,
		duration,
		title: parsedBlock.title,
		activity: parsedBlock.activity,
		category: parsedBlock.category,
		tags: parsedBlock.tags ?? [],
		transcript,
		audioUrl,
	};
}

async function createParsedTimeBlocks(
	userId: string,
	transcript: string,
	parsedBlocks: Array<{
		startTime: string;
		endTime: string;
		title?: string;
		activity: string;
		sourceText?: string;
		category?: string;
		tags?: string[];
	}>,
	audioUrl?: string,
) {
	const payloads = parsedBlocks
		.map((block) => normalizeParsedTimeBlockPayload(block, transcript, audioUrl))
		.filter((block): block is NonNullable<typeof block> => block !== null);

	if (payloads.length === 0) {
		return 0;
	}

	await db.$transaction(
		payloads.map((payload) =>
			db.timeBlock.create({
				data: {
					userId,
					...payload,
				},
			}),
		),
	);

	return payloads.length;
}

async function processSubmittedTranscript(payload: SubmittedTranscriptPayload) {
	try {
		const parsedResult = await parseTimeFromText(
			payload.transcript,
			payload.parseContext.recordingStartTime,
			payload.parseContext.timezoneOffset,
			payload.parseContext.gapContext,
		);
		const createdCount = await createParsedTimeBlocks(
			payload.userId,
			payload.transcript,
			parsedResult.timeBlocks,
			payload.audioUrl,
		);
		const parsedJson = buildVoiceTranscriptSuccessPayload(
			parsedResult,
		) as Prisma.InputJsonValue;

		await db.voiceTranscript.update({
			where: { id: payload.transcriptId },
			data: {
				parsedJson,
				parsedCount: createdCount,
			},
		});
	} catch (error) {
		console.error("Background transcript processing failed:", error);
		const parsedJson = buildVoiceTranscriptFailurePayload(
			error instanceof Error ? error.message : "解析失败",
		) as Prisma.InputJsonValue;

		try {
			await db.voiceTranscript.update({
				where: { id: payload.transcriptId },
				data: {
					parsedJson,
					parsedCount: 0,
				},
			});
		} catch (updateError) {
			console.error("Failed to persist transcript error status:", updateError);
		}
	}
}

export const voiceRouter = new Hono()
	.post("/transcribe-audio", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}

			const formData = await c.req.formData();
			const audio = formData.get("audio");
			if (!(audio instanceof File)) {
				return c.json({ error: "Missing audio file" }, 400);
			}

			if (audio.size === 0) {
				return c.json({ error: "Audio file is empty" }, 400);
			}

			if (audio.size > MAX_AUDIO_SIZE_BYTES) {
				return c.json(
					{
						error: `Audio file too large, maximum size is ${Math.floor(MAX_AUDIO_SIZE_BYTES / (1024 * 1024))}MB`,
					},
					400,
				);
			}

			const transcript = await transcribeAudioFile(audio);
			if (!transcript) {
				return c.json({ error: "No transcript generated" }, 422);
			}

			return c.json({
				success: true,
				transcript,
			});
		} catch (error) {
			console.error("Audio transcription error:", error);
			return c.json(
				{
					error: error instanceof Error ? error.message : "语音识别失败",
				},
				500,
			);
		}
	})
	.post("/parse-text", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const userId = sessionOrError.user.id;

			const body = await c.req.json();
			const data = ParseTextSchema.parse(body);
			const parseContext = resolveParseContext(data);
			const transcript = data.text.trim();
			const parsedResult = await parseTimeFromText(
				transcript,
				parseContext.recordingStartTime,
				parseContext.timezoneOffset,
				parseContext.gapContext,
			);
			const parsedJson = buildVoiceTranscriptSuccessPayload(
				parsedResult,
			) as Prisma.InputJsonValue;

			await db.voiceTranscript.create({
				data: {
					userId,
					transcript,
					audioUrl: data.audioUrl,
					parsedJson,
					parsedCount: parsedResult.timeBlocks.length,
				},
			});

			return c.json({
				success: true,
				transcript,
				parsed: parsedResult.timeBlocks,
				quickNotes: parsedResult.quickNotes,
			});
		} catch (error) {
			console.error("Text parsing error:", error);
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid input", details: error.issues }, 400);
			}
			return c.json(
				{
					error: error instanceof Error ? error.message : "文本解析失败",
				},
				500,
			);
		}
	})
	.post("/submit", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const userId = sessionOrError.user.id;

			const body = await c.req.json();
			const data = ParseTextSchema.parse(body);
			const parseContext = resolveParseContext(data);
			const transcript = data.text.trim();

			const parsedJson = buildVoiceTranscriptProcessingPayload({
				recordingStartTime: parseContext.recordingStartTime.toISOString(),
				timezoneOffset: parseContext.timezoneOffset,
				gapStartTime: parseContext.gapContext?.startTime.toISOString(),
				gapEndTime: parseContext.gapContext?.endTime.toISOString(),
			}) as Prisma.InputJsonValue;

			const created = await db.voiceTranscript.create({
				data: {
					userId,
					transcript,
					audioUrl: data.audioUrl,
					parsedJson,
					parsedCount: 0,
				},
				select: {
					id: true,
				},
			});

			void processSubmittedTranscript({
				transcriptId: created.id,
				userId,
				transcript,
				audioUrl: data.audioUrl,
				parseContext,
			});

			return c.json({
				success: true,
				transcriptId: created.id,
			});
		} catch (error) {
			console.error("Transcript submit error:", error);
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid input", details: error.issues }, 400);
			}
			return c.json(
				{
					error: error instanceof Error ? error.message : "提交失败",
				},
				500,
			);
		}
	})
	.get("/history", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const userId = sessionOrError.user.id;
			const page = Number(c.req.query("page") ?? "1");
			const limit = 20;

			const [items, total] = await Promise.all([
				db.voiceTranscript.findMany({
					where: { userId },
					orderBy: { createdAt: "desc" },
					skip: (page - 1) * limit,
					take: limit,
					select: {
						id: true,
						transcript: true,
						parsedJson: true,
						parsedCount: true,
						createdAt: true,
					},
				}),
				db.voiceTranscript.count({ where: { userId } }),
			]);

			return c.json({ items, total, page, limit });
		} catch (_error) {
			return c.json({ error: "获取历史失败" }, 500);
		}
	});
