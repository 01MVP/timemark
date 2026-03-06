import { Hono } from "hono";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/client";
import { z } from "zod";
import { parseTimeFromText } from "../lib/time-parser";
import { requireAuth } from "../middleware/auth";

const DEFAULT_TIMEZONE_OFFSET = -480;

const ParseTextSchema = z.object({
	text: z.string().min(1).max(2000),
	recordingStartTime: z.string().datetime().optional(),
	timezoneOffset: z.number().int().optional(),
	gapStartTime: z.string().datetime().optional(),
	gapEndTime: z.string().datetime().optional(),
	audioUrl: z.string().min(1).optional(),
});

export const voiceRouter = new Hono()
	.post("/parse-text", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;
			const userId = session.user.id;

			const body = await c.req.json();
			const data = ParseTextSchema.parse(body);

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

			const transcript = data.text.trim();
			const parsedResult = await parseTimeFromText(
				transcript,
				recordingStartTime,
				timezoneOffset,
				gapContext,
			);
			const parsedJson = JSON.parse(JSON.stringify(parsedResult)) as Prisma.InputJsonValue;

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
		} catch (error) {
			return c.json({ error: "获取历史失败" }, 500);
		}
	});
