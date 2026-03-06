import { Hono } from "hono";
import { z } from "zod";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/client";
import {
	buildOverlapRangeWhere,
	getLocalDayUtcRange,
	getTodayInTimezone,
	parseLocalDate,
	parseTimezoneOffset,
} from "../lib/date-utils";
import { detectGaps } from "../lib/time-parser";
import { requireAuth } from "../middleware/auth";

const CreateTimeBlockSchema = z.object({
	startTime: z.string().datetime(),
	endTime: z.string().datetime().optional(),
	title: z.string().max(20).optional(),
	activity: z.string(),
	category: z.string().optional(),
	tags: z.array(z.string()).optional(),
	transcript: z.string(),
	audioUrl: z.string().optional(),
	confidence: z.number().optional(),
});

const BatchCreateTimeBlocksSchema = z.object({
	timeBlocks: z.array(CreateTimeBlockSchema).min(1).max(50),
});

const UpdateTimeBlockSchema = z.object({
	startTime: z.string().datetime().optional(),
	endTime: z.string().datetime().optional(),
	title: z.string().max(20).optional(),
	activity: z.string().optional(),
	category: z.string().optional(),
	tags: z.array(z.string()).optional(),
});

class TimeBlockValidationError extends Error {}

function extractQuickNotes(transcript: {
	transcript: string;
	parsedJson: Prisma.JsonValue | null;
	parsedCount: number;
}) {
	const notesFromParsedJson =
		typeof transcript.parsedJson === "object" &&
		transcript.parsedJson !== null &&
		"quickNotes" in transcript.parsedJson
			? ((
					transcript.parsedJson as {
						quickNotes?: unknown;
					}
				).quickNotes ?? [])
			: [];

	const quickNotes = Array.isArray(notesFromParsedJson)
		? notesFromParsedJson
				.filter((note): note is string => typeof note === "string")
				.map((note) => note.trim())
				.filter((note) => note.length > 0)
		: [];

	if (quickNotes.length > 0) {
		return quickNotes;
	}

	if (transcript.parsedCount === 0) {
		const fallback = transcript.transcript.trim();
		if (fallback.length > 0) {
			return [fallback];
		}
	}

	return [];
}

function validateTimeRange(startTime: Date, endTime: Date | null): void {
	if (Number.isNaN(startTime.getTime())) {
		throw new TimeBlockValidationError("开始时间格式无效");
	}

	if (!endTime) {
		return;
	}

	if (Number.isNaN(endTime.getTime())) {
		throw new TimeBlockValidationError("结束时间格式无效");
	}

	if (endTime <= startTime) {
		throw new TimeBlockValidationError("结束时间必须晚于开始时间");
	}

	const durationHours = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);
	if (durationHours > 24) {
		throw new TimeBlockValidationError("时间跨度不能超过24小时");
	}
}

function buildCreatePayload(data: z.infer<typeof CreateTimeBlockSchema>) {
	const startTime = new Date(data.startTime);
	const endTime = data.endTime ? new Date(data.endTime) : null;

	validateTimeRange(startTime, endTime);

	const duration = endTime
		? Math.floor((endTime.getTime() - startTime.getTime()) / (1000 * 60))
		: undefined;

	return {
		startTime,
		endTime,
		duration,
		title: data.title,
		activity: data.activity,
		category: data.category,
		tags: data.tags || [],
		transcript: data.transcript,
		audioUrl: data.audioUrl,
		confidence: data.confidence,
	};
}

function clampBlockToDay(
	block: {
		startTime: Date;
		endTime: Date | null;
		duration: number | null;
	},
	dayStartUtc: Date,
	dayEndUtc: Date,
) {
	const startTime = block.startTime < dayStartUtc ? dayStartUtc : block.startTime;
	const endTime = block.endTime && block.endTime > dayEndUtc ? dayEndUtc : block.endTime;

	let duration = block.duration;
	if (endTime) {
		duration = Math.floor((endTime.getTime() - startTime.getTime()) / (1000 * 60));
	}

	return {
		...block,
		startTime,
		endTime,
		duration,
	};
}

export const timeBlocksRouter = new Hono()
	// Get all time blocks for a specific date
	.get("/", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const timezoneOffset = parseTimezoneOffset(c.req.query("timezoneOffset"));
			const date = c.req.query("date");
			let targetDate = getTodayInTimezone(timezoneOffset);
			if (date) {
				const parsedDate = parseLocalDate(date);
				if (!parsedDate) {
					return c.json({ error: "Invalid date format, expected YYYY-MM-DD" }, 400);
				}
				targetDate = parsedDate;
			}

			const { dayStartUtc, dayEndUtc } = getLocalDayUtcRange(targetDate, timezoneOffset);

			const dbTimeBlocks = await db.timeBlock.findMany({
				where: {
					userId,
					...buildOverlapRangeWhere(dayStartUtc, dayEndUtc),
				},
				orderBy: {
					startTime: "asc",
				},
			});

			const timeBlocks = dbTimeBlocks.map((block) =>
				clampBlockToDay(block, dayStartUtc, dayEndUtc),
			);
			const gaps = detectGaps(timeBlocks, dayStartUtc, dayEndUtc);
			const rawQuickNoteRecords = await db.voiceTranscript.findMany({
				where: {
					userId,
					createdAt: {
						gte: dayStartUtc,
						lt: dayEndUtc,
					},
				},
				orderBy: { createdAt: "desc" },
				select: {
					id: true,
					transcript: true,
					parsedJson: true,
					parsedCount: true,
					createdAt: true,
				},
				take: 30,
			});
			const quickNotes = rawQuickNoteRecords.flatMap((record) =>
				extractQuickNotes(record).map((content) => ({
					id: record.id,
					content,
					createdAt: record.createdAt,
				})),
			);

			return c.json({
				success: true,
				timeBlocks,
				gaps,
				quickNotes,
			});
		} catch (error) {
			console.error("Get time blocks error:", error);
			return c.json({ error: "Failed to fetch time blocks" }, 500);
		}
	})

	// Create a new time block
	.post("/", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const body = await c.req.json();
			const data = CreateTimeBlockSchema.parse(body);
			const payload = buildCreatePayload(data);

			const timeBlock = await db.timeBlock.create({
				data: {
					userId,
					...payload,
				},
			});

			return c.json({
				success: true,
				timeBlock,
			});
		} catch (error) {
			console.error("Create time block error:", error);
			if (error instanceof TimeBlockValidationError) {
				return c.json({ error: error.message }, 400);
			}
			return c.json(
				{
					error: error instanceof Error ? error.message : "Failed to create time block",
				},
				500,
			);
		}
	})

	// Batch create multiple time blocks
	.post("/batch", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;
			const userId = session.user.id;

			const body = await c.req.json();
			const data = BatchCreateTimeBlocksSchema.parse(body);
			const payloads = data.timeBlocks.map((timeBlock) => buildCreatePayload(timeBlock));

			const createdBlocks = await db.$transaction(
				payloads.map((payload) =>
					db.timeBlock.create({
						data: {
							userId,
							...payload,
						},
					}),
				),
			);

			return c.json({
				success: true,
				timeBlocks: createdBlocks,
			});
		} catch (error) {
			console.error("Batch create time blocks error:", error);
			if (error instanceof TimeBlockValidationError) {
				return c.json({ error: error.message }, 400);
			}
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid input", details: error.issues }, 400);
			}
			return c.json({ error: "Failed to create time blocks" }, 500);
		}
	})

	// Update a time block
	.patch("/:id", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError; // Returns 401 error
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const id = c.req.param("id");
			const body = await c.req.json();
			const data = UpdateTimeBlockSchema.parse(body);

			// Check if time block exists and belongs to user
			const existing = await db.timeBlock.findFirst({
				where: { id, userId },
			});

			if (!existing) {
				return c.json({ error: "Time block not found" }, 404);
			}

			// Calculate new duration if times are updated
			let duration: number | undefined;
			const startTime = data.startTime ? new Date(data.startTime) : existing.startTime;
			const endTime = data.endTime ? new Date(data.endTime) : existing.endTime;

			// Validate time range
			if (endTime) {
				if (endTime <= startTime) {
					return c.json({ error: "结束时间必须晚于开始时间" }, 400);
				}

				// Check if time span is reasonable (< 24 hours)
				const durationHours = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);
				if (durationHours > 24) {
					return c.json({ error: "时间跨度不能超过24小时" }, 400);
				}

				duration = Math.floor((endTime.getTime() - startTime.getTime()) / (1000 * 60));
			}

			const timeBlock = await db.timeBlock.update({
				where: { id },
				data: {
					...(data.startTime !== undefined && {
						startTime: new Date(data.startTime),
					}),
					...(data.endTime !== undefined && {
						endTime: new Date(data.endTime),
					}),
					...(duration !== undefined && { duration }),
					...(data.title !== undefined && { title: data.title }),
					...(data.activity !== undefined && {
						activity: data.activity,
					}),
					...(data.category !== undefined && {
						category: data.category,
					}),
					...(data.tags !== undefined && { tags: data.tags }),
				},
			});

			return c.json({
				success: true,
				timeBlock,
			});
		} catch (error) {
			console.error("Update time block error:", error);
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid input", details: error.issues }, 400);
			}
			if (error instanceof TimeBlockValidationError) {
				return c.json({ error: error.message }, 400);
			}
			return c.json({ error: "Failed to update time block" }, 500);
		}
	})

	// Delete a time block
	.delete("/:id", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError; // Returns 401 error
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const id = c.req.param("id");

			// Check if time block exists and belongs to user
			const existing = await db.timeBlock.findFirst({
				where: { id, userId },
			});

			if (!existing) {
				return c.json({ error: "Time block not found" }, 404);
			}

			await db.timeBlock.delete({
				where: { id },
			});

			return c.json({
				success: true,
				message: "Time block deleted",
			});
		} catch (error) {
			console.error("Delete time block error:", error);
			return c.json({ error: "Failed to delete time block" }, 500);
		}
	});
