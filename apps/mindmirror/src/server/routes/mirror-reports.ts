import { db } from "@/lib/db";
import type { Prisma } from "@/generated/client";
import { generateText } from "@community/lib-server/ai";
import { Hono } from "hono";
import { z } from "zod";
import {
	buildOverlapRangeWhere,
	getLocalDayUtcRange,
	getTodayInTimezone,
	parseDateInputToLocalDate,
	parseTimezoneOffset,
} from "../lib/date-utils";
import {
	type MirrorGeneratedReport,
	type MirrorPrincipleAlignmentItem,
	type MirrorSourceTimeBlock,
	type MirrorSourceTranscript,
	type MirrorTimeDistributionItem,
	generateMirrorReport,
} from "../lib/mirror-report";
import { normalizeMirrorProfile } from "../lib/mirror-presets";
import { clipBlockToRange } from "../lib/time-block-range";
import { requireAuth } from "../middleware/auth";

const RequestReportSchema = z.object({
	date: z.string().optional(),
	timezoneOffset: z.number().int().optional(),
	force: z.boolean().optional(),
});

const NightlyReportSchema = z.object({
	date: z.string().optional(),
	timezoneOffset: z.number().int().optional(),
	force: z.boolean().optional(),
});

const ChatRequestSchema = z.object({
	reportId: z.string().min(1),
	message: z.string().min(1).max(2000),
});

function toStringArray(value: unknown, limit = 12): string[] {
	if (!Array.isArray(value)) {
		return [];
	}

	return value
		.map((item) => (typeof item === "string" ? item.trim() : ""))
		.filter((item) => item.length > 0)
		.slice(0, limit);
}

function toTimeDistribution(value: unknown): MirrorTimeDistributionItem[] {
	if (!Array.isArray(value)) {
		return [];
	}

	const result: MirrorTimeDistributionItem[] = [];

	for (const item of value) {
		if (typeof item !== "object" || item === null) {
			continue;
		}

		const row = item as {
			category?: unknown;
			minutes?: unknown;
			percentage?: unknown;
		};

		if (
			typeof row.category !== "string" ||
			typeof row.minutes !== "number" ||
			typeof row.percentage !== "number"
		) {
			continue;
		}

		result.push({
			category: row.category,
			minutes: Math.max(0, Math.floor(row.minutes)),
			percentage: Number(row.percentage.toFixed(1)),
		});
	}

	return result;
}

function toPrincipleAlignment(value: unknown): MirrorPrincipleAlignmentItem[] {
	if (!Array.isArray(value)) {
		return [];
	}

	const result: MirrorPrincipleAlignmentItem[] = [];

	for (const item of value) {
		if (typeof item !== "object" || item === null) {
			continue;
		}

		const row = item as {
			principle?: unknown;
			score?: unknown;
			evidence?: unknown;
			suggestion?: unknown;
		};

		if (
			typeof row.principle !== "string" ||
			typeof row.score !== "number" ||
			typeof row.evidence !== "string" ||
			typeof row.suggestion !== "string"
		) {
			continue;
		}

		result.push({
			principle: row.principle,
			score: Math.max(0, Math.min(100, Math.round(row.score))),
			evidence: row.evidence,
			suggestion: row.suggestion,
		});
	}

	return result;
}

function serializeMirrorReport(report: {
	id: string;
	userId: string;
	date: Date;
	sourceTranscriptCount: number;
	sourceTimeBlockCount: number;
	totalMinutes: number;
	summary: string;
	mirrorInsight: string;
	chatStarter: string;
	keyIssues: string[];
	suggestions: string[];
	timeDistribution: unknown;
	principleAlignment: unknown;
	createdAt: Date;
	updatedAt: Date;
}) {
	return {
		id: report.id,
		userId: report.userId,
		date: report.date,
		sourceTranscriptCount: report.sourceTranscriptCount,
		sourceTimeBlockCount: report.sourceTimeBlockCount,
		totalMinutes: report.totalMinutes,
		summary: report.summary,
		mirrorInsight: report.mirrorInsight,
		chatStarter: report.chatStarter,
		keyIssues: report.keyIssues,
		suggestions: report.suggestions,
		timeDistribution: toTimeDistribution(report.timeDistribution),
		principleAlignment: toPrincipleAlignment(report.principleAlignment),
		createdAt: report.createdAt,
		updatedAt: report.updatedAt,
	};
}

async function loadSourceData(input: {
	userId: string;
	dayStartUtc: Date;
	dayEndUtc: Date;
}): Promise<{
	timeBlocks: MirrorSourceTimeBlock[];
	transcripts: MirrorSourceTranscript[];
}> {
	const [rawBlocks, rawTranscripts] = await Promise.all([
		db.timeBlock.findMany({
			where: {
				userId: input.userId,
				...buildOverlapRangeWhere(input.dayStartUtc, input.dayEndUtc),
			},
			orderBy: { startTime: "asc" },
			select: {
				startTime: true,
				endTime: true,
				duration: true,
				activity: true,
				category: true,
				isGap: true,
			},
		}),
		db.voiceTranscript.findMany({
			where: {
				userId: input.userId,
				createdAt: {
					gte: input.dayStartUtc,
					lt: input.dayEndUtc,
				},
			},
			orderBy: { createdAt: "asc" },
			select: {
				transcript: true,
				createdAt: true,
			},
		}),
	]);

	const timeBlocks = rawBlocks
		.map((item) => {
			const clipped = clipBlockToRange(
				{
					startTime: item.startTime,
					endTime: item.endTime,
					duration: item.duration,
				},
				input.dayStartUtc,
				input.dayEndUtc,
			);

			if (!clipped) {
				return null;
			}

			return {
				startTime: clipped.startTime,
				endTime: clipped.endTime,
				duration: clipped.duration,
				activity: item.activity,
				category: item.category,
				isGap: item.isGap,
			};
		})
		.filter((item) => item !== null) as MirrorSourceTimeBlock[];

	const transcripts = rawTranscripts.map((item) => ({
		transcript: item.transcript,
		createdAt: item.createdAt,
	}));

	return { timeBlocks, transcripts };
}

async function loadUserPrinciples(userId: string) {
	const profile = await db.mirrorProfile.findUnique({
		where: { userId },
		select: {
			selectedPreset: true,
			principles: true,
			goals: true,
		},
	});

	return normalizeMirrorProfile({
		selectedPreset: profile?.selectedPreset,
		principles: profile?.principles,
		goals: profile?.goals,
	});
}

async function createOrRefreshDailyMirrorReport(input: {
	userId: string;
	targetDate: Date;
	timezoneOffset: number;
	force?: boolean;
}) {
	const existing = await db.mirrorDailyReport.findUnique({
		where: {
			userId_date: {
				userId: input.userId,
				date: input.targetDate,
			},
		},
	});

	if (existing && !input.force) {
		return {
			report: existing,
			created: false,
			skipped: false,
		};
	}

	const { dayStartUtc, dayEndUtc } = getLocalDayUtcRange(input.targetDate, input.timezoneOffset);

	const [{ timeBlocks, transcripts }, profile] = await Promise.all([
		loadSourceData({
			userId: input.userId,
			dayStartUtc,
			dayEndUtc,
		}),
		loadUserPrinciples(input.userId),
	]);

	if (timeBlocks.length === 0 && transcripts.length === 0) {
		return {
			report: existing ?? null,
			created: false,
			skipped: true,
		};
	}

	const generated: MirrorGeneratedReport = await generateMirrorReport({
		targetDate: input.targetDate,
		timeBlocks,
		transcripts,
		principles: profile.principles,
		goals: profile.goals,
	});

	const persisted = await db.mirrorDailyReport.upsert({
		where: {
			userId_date: {
				userId: input.userId,
				date: input.targetDate,
			},
		},
		create: {
			userId: input.userId,
			date: input.targetDate,
			sourceTranscriptCount: generated.sourceTranscriptCount,
			sourceTimeBlockCount: generated.sourceTimeBlockCount,
			totalMinutes: generated.totalMinutes,
			summary: generated.summary,
			mirrorInsight: generated.mirrorInsight,
			chatStarter: generated.chatStarter,
			keyIssues: generated.keyIssues,
			suggestions: generated.suggestions,
			timeDistribution: generated.timeDistribution as unknown as Prisma.InputJsonValue,
			principleAlignment: generated.principleAlignment as unknown as Prisma.InputJsonValue,
		},
		update: {
			sourceTranscriptCount: generated.sourceTranscriptCount,
			sourceTimeBlockCount: generated.sourceTimeBlockCount,
			totalMinutes: generated.totalMinutes,
			summary: generated.summary,
			mirrorInsight: generated.mirrorInsight,
			chatStarter: generated.chatStarter,
			keyIssues: generated.keyIssues,
			suggestions: generated.suggestions,
			timeDistribution: generated.timeDistribution as unknown as Prisma.InputJsonValue,
			principleAlignment: generated.principleAlignment as unknown as Prisma.InputJsonValue,
		},
	});

	return {
		report: persisted,
		created: true,
		skipped: false,
	};
}

function parseTargetDate(input: {
	date: string | null | undefined;
	timezoneOffset: number;
}) {
	if (!input.date) {
		return getTodayInTimezone(input.timezoneOffset);
	}

	const parsed = parseDateInputToLocalDate(input.date, input.timezoneOffset);
	if (!parsed) {
		return null;
	}

	return parsed;
}

function buildChatPrompt(input: {
	reportSummary: string;
	reportMirrorInsight: string;
	chatStarter: string;
	principleAlignment: MirrorPrincipleAlignmentItem[];
	timeDistribution: MirrorTimeDistributionItem[];
	history: Array<{ role: string; content: string }>;
	message: string;
}) {
	const alignmentText = input.principleAlignment
		.map(
			(item) =>
				`- ${item.principle}: ${item.score}分；证据：${item.evidence}；建议：${item.suggestion}`,
		)
		.join("\n");

	const distributionText = input.timeDistribution
		.map((item) => `- ${item.category}: ${item.minutes}分钟 (${item.percentage}%)`)
		.join("\n");

	const historyText = input.history
		.slice(-8)
		.map((item) => `${item.role === "user" ? "用户" : "心镜"}: ${item.content}`)
		.join("\n");

	return `你是“心镜”App中的心理反思陪伴助手。你要结合日报，帮助用户更诚实地看见自己，并提供可执行建议。

【今日镜像总结】
${input.reportSummary}

【镜像洞察】
${input.reportMirrorInsight}

【可追问引导】
${input.chatStarter}

【原则对齐情况】
${alignmentText || "暂无"}

【时间分布】
${distributionText || "暂无"}

【最近对话】
${historyText || "无"}

【用户新问题】
${input.message}

请用中文回答，限制在120字内，语气温和具体，不说空话。最后附上一句下一步行动建议。`;
}

export const mirrorReportsRouter = new Hono()
	.get("/", async (c) => {
		const sessionOrError = await requireAuth(c);
		if ("status" in sessionOrError) {
			return sessionOrError;
		}

		const userId = sessionOrError.user.id;
		const timezoneOffset = parseTimezoneOffset(c.req.query("timezoneOffset"));
		const targetDate = parseTargetDate({
			date: c.req.query("date"),
			timezoneOffset,
		});

		if (!targetDate) {
			return c.json({ error: "Invalid date format" }, 400);
		}

		const report = await db.mirrorDailyReport.findUnique({
			where: {
				userId_date: {
					userId,
					date: targetDate,
				},
			},
		});

		if (!report) {
			return c.json({ success: true, report: null });
		}

		return c.json({
			success: true,
			report: serializeMirrorReport(report),
		});
	})
	.post("/", async (c) => {
		const sessionOrError = await requireAuth(c);
		if ("status" in sessionOrError) {
			return sessionOrError;
		}

		const userId = sessionOrError.user.id;

		let payload: z.infer<typeof RequestReportSchema>;
		try {
			const body = await c.req.json();
			payload = RequestReportSchema.parse(body);
		} catch {
			payload = {};
		}

		const timezoneOffset = payload.timezoneOffset ?? 0;
		const targetDate = parseTargetDate({
			date: payload.date,
			timezoneOffset,
		});

		if (!targetDate) {
			return c.json({ error: "Invalid date format" }, 400);
		}

		const result = await createOrRefreshDailyMirrorReport({
			userId,
			targetDate,
			timezoneOffset,
			force: payload.force,
		});

		if (result.skipped || !result.report) {
			return c.json(
				{
					success: false,
					error: "No voice records found for this date",
				},
				404,
			);
		}

		return c.json({
			success: true,
			report: serializeMirrorReport(result.report),
			created: result.created,
		});
	})
	.post("/nightly", async (c) => {
		const configuredSecret = process.env.MINDMIRROR_NIGHTLY_SECRET?.trim();
		if (!configuredSecret) {
			return c.json({ error: "Nightly secret is not configured" }, 500);
		}

		const providedSecret = c.req.header("x-mindmirror-secret")?.trim();
		if (providedSecret !== configuredSecret) {
			return c.json({ error: "Unauthorized" }, 401);
		}

		let payload: z.infer<typeof NightlyReportSchema>;
		try {
			const body = await c.req.json();
			payload = NightlyReportSchema.parse(body);
		} catch {
			payload = {};
		}

		const timezoneOffset = payload.timezoneOffset ?? 0;
		const targetDate = parseTargetDate({
			date: payload.date,
			timezoneOffset,
		});

		if (!targetDate) {
			return c.json({ error: "Invalid date format" }, 400);
		}

		const { dayStartUtc, dayEndUtc } = getLocalDayUtcRange(targetDate, timezoneOffset);

		const [usersFromBlocks, usersFromTranscripts] = await Promise.all([
			db.timeBlock.findMany({
				where: {
					...buildOverlapRangeWhere(dayStartUtc, dayEndUtc),
				},
				select: { userId: true },
				distinct: ["userId"],
			}),
			db.voiceTranscript.findMany({
				where: {
					createdAt: {
						gte: dayStartUtc,
						lt: dayEndUtc,
					},
				},
				select: { userId: true },
				distinct: ["userId"],
			}),
		]);

		const userIds = Array.from(
			new Set([
				...usersFromBlocks.map((item) => item.userId),
				...usersFromTranscripts.map((item) => item.userId),
			]),
		);

		let createdCount = 0;
		let skippedCount = 0;
		let existingCount = 0;

		for (const userId of userIds) {
			const result = await createOrRefreshDailyMirrorReport({
				userId,
				targetDate,
				timezoneOffset,
				force: payload.force,
			});

			if (result.skipped) {
				skippedCount += 1;
				continue;
			}

			if (result.created) {
				createdCount += 1;
				continue;
			}

			existingCount += 1;
		}

		return c.json({
			success: true,
			date: targetDate,
			processedUsers: userIds.length,
			createdCount,
			existingCount,
			skippedCount,
		});
	})
	.get("/chat/:reportId", async (c) => {
		const sessionOrError = await requireAuth(c);
		if ("status" in sessionOrError) {
			return sessionOrError;
		}

		const userId = sessionOrError.user.id;
		const reportId = c.req.param("reportId");

		const report = await db.mirrorDailyReport.findFirst({
			where: {
				id: reportId,
				userId,
			},
			select: { id: true },
		});

		if (!report) {
			return c.json({ error: "Mirror report not found" }, 404);
		}

		const messages = await db.mirrorChatMessage.findMany({
			where: {
				userId,
				reportId,
			},
			orderBy: { createdAt: "asc" },
			select: {
				id: true,
				role: true,
				content: true,
				createdAt: true,
			},
		});

		return c.json({ success: true, messages });
	})
	.post("/chat", async (c) => {
		const sessionOrError = await requireAuth(c);
		if ("status" in sessionOrError) {
			return sessionOrError;
		}

		const userId = sessionOrError.user.id;

		let payload: z.infer<typeof ChatRequestSchema>;
		try {
			const body = await c.req.json();
			payload = ChatRequestSchema.parse(body);
		} catch (error) {
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid payload", details: error.issues }, 400);
			}
			return c.json({ error: "Invalid payload" }, 400);
		}

		const report = await db.mirrorDailyReport.findFirst({
			where: {
				id: payload.reportId,
				userId,
			},
			select: {
				id: true,
				summary: true,
				mirrorInsight: true,
				chatStarter: true,
				timeDistribution: true,
				principleAlignment: true,
			},
		});

		if (!report) {
			return c.json({ error: "Mirror report not found" }, 404);
		}

		const recentMessages = await db.mirrorChatMessage.findMany({
			where: {
				userId,
				reportId: report.id,
			},
			orderBy: { createdAt: "asc" },
			take: 12,
			select: {
				role: true,
				content: true,
			},
		});

		const chatPrompt = buildChatPrompt({
			reportSummary: report.summary,
			reportMirrorInsight: report.mirrorInsight,
			chatStarter: report.chatStarter,
			principleAlignment: toPrincipleAlignment(report.principleAlignment),
			timeDistribution: toTimeDistribution(report.timeDistribution),
			history: recentMessages,
			message: payload.message,
		});

		let reply =
			"你刚提的问题很关键。先从今天最让你波动的一件事开始拆解，我会陪你一步步看清。下一步：写下这件事触发你的第一个念头。";

		try {
			const completion = await generateText(chatPrompt, {
				temperature: 0.5,
				maxOutputTokens: 300,
			});

			const content = completion.text.trim();
			if (content.length > 0) {
				reply = content;
			}
		} catch (error) {
			console.error("Failed to generate mirror chat reply:", error);
		}

		const [userMessage, assistantMessage] = await db.$transaction([
			db.mirrorChatMessage.create({
				data: {
					userId,
					reportId: report.id,
					role: "user",
					content: payload.message,
				},
				select: {
					id: true,
					role: true,
					content: true,
					createdAt: true,
				},
			}),
			db.mirrorChatMessage.create({
				data: {
					userId,
					reportId: report.id,
					role: "assistant",
					content: reply,
				},
				select: {
					id: true,
					role: true,
					content: true,
					createdAt: true,
				},
			}),
		]);

		return c.json({
			success: true,
			messages: [userMessage, assistantMessage],
		});
	});
