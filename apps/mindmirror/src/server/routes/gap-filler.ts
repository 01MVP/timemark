import { Hono } from "hono";
import { db } from "@/lib/db";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";
import { fillGapWithAI } from "../lib/gap-filler";
import { startOfDay, endOfDay } from "date-fns";
import { parseLocalDate } from "../lib/date-utils";

const FillGapRequestSchema = z.object({
	gapStart: z.string(),
	gapEnd: z.string(),
	date: z.string(),
});

const TimeStringSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Time must be HH:mm");

const AcceptSuggestionsSchema = z.object({
	suggestions: z
		.array(
			z.object({
				startTime: TimeStringSchema,
				endTime: TimeStringSchema,
				activity: z.string().min(1),
				category: z.string().min(1),
			}),
		)
		.min(1)
		.max(20),
	date: z.string(),
});

function parseMinutes(time: string): number {
	const [hour, minute] = time.split(":").map(Number);
	return hour * 60 + minute;
}

export const gapFillerRouter = new Hono()
	.post("/suggest", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;
			const userId = session.user.id;

			const body = await c.req.json();
			const { gapStart, gapEnd, date } = FillGapRequestSchema.parse(body);

			const gapStartDate = new Date(gapStart);
			const gapEndDate = new Date(gapEnd);
			const targetDate = parseLocalDate(date);
			if (!targetDate) {
				return c.json({ error: "Invalid date format, expected YYYY-MM-DD" }, 400);
			}

			// Get time blocks for context
			const timeBlocks = await db.timeBlock.findMany({
				where: {
					userId,
					startTime: {
						gte: startOfDay(targetDate),
						lte: endOfDay(targetDate),
					},
					isGap: false,
				},
				orderBy: { startTime: "asc" },
			});

			// Find prev and next activities
			const prevActivity = timeBlocks
				.filter(
					(b): b is typeof b & { endTime: Date } =>
						b.endTime !== null &&
						new Date(b.endTime).getTime() <= gapStartDate.getTime(),
				)
				.sort((a, b) => new Date(b.endTime).getTime() - new Date(a.endTime).getTime())[0];

			const nextActivity = timeBlocks
				.filter((b) => new Date(b.startTime).getTime() >= gapEndDate.getTime())
				.sort(
					(a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
				)[0];

			// Get recent history (last 7 days, same time range)
			const sevenDaysAgo = new Date(targetDate);
			sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

			const gapHour = gapStartDate.getHours();
			const recentHistory = await db.timeBlock.findMany({
				where: {
					userId,
					startTime: {
						gte: startOfDay(sevenDaysAgo),
						lt: startOfDay(targetDate),
					},
					isGap: false,
				},
				orderBy: { startTime: "desc" },
				take: 50,
			});

			// Filter to similar time of day (±2 hours)
			const relevantHistory = recentHistory
				.filter((b): b is typeof b & { endTime: Date } => {
					const blockHour = new Date(b.startTime).getHours();
					return b.endTime !== null && Math.abs(blockHour - gapHour) <= 2;
				})
				.slice(0, 10)
				.map((b) => ({
					activity: b.activity,
					category: b.category || "其他",
					startTime: b.startTime.toISOString(),
					endTime: b.endTime.toISOString(),
				}));

			// Get default time blocks that overlap with gap
			const defaultBlocks = await db.defaultTimeBlock.findMany({
				where: {
					userId,
					isEnabled: true,
				},
			});

			const targetDayOfWeek = targetDate.getDay();
			const previousDayOfWeek = (targetDayOfWeek + 6) % 7;

			const relevantDefaults = defaultBlocks
				.filter((d) => {
					const [startHour, startMin] = d.startTime.split(":").map(Number);
					const [endHour, endMin] = d.endTime.split(":").map(Number);
					const appliesEveryDay = d.daysOfWeek.length === 0;

					const defaultStart = new Date(targetDate);
					defaultStart.setHours(startHour, startMin, 0, 0);

					const defaultEnd = new Date(targetDate);
					defaultEnd.setHours(endHour, endMin, 0, 0);
					const isOvernight = defaultEnd <= defaultStart;
					if (isOvernight) {
						defaultEnd.setDate(defaultEnd.getDate() + 1);
					}

					const overlapsCurrentDay =
						defaultStart.getTime() < gapEndDate.getTime() &&
						defaultEnd.getTime() > gapStartDate.getTime();
					const currentDayEnabled =
						appliesEveryDay || d.daysOfWeek.includes(targetDayOfWeek);

					if (currentDayEnabled && overlapsCurrentDay) {
						return true;
					}

					if (!isOvernight) {
						return false;
					}

					const previousDayEnabled =
						appliesEveryDay || d.daysOfWeek.includes(previousDayOfWeek);
					if (!previousDayEnabled) {
						return false;
					}

					const previousStart = new Date(defaultStart);
					previousStart.setDate(previousStart.getDate() - 1);
					const previousEnd = new Date(defaultEnd);
					previousEnd.setDate(previousEnd.getDate() - 1);

					return (
						previousStart.getTime() < gapEndDate.getTime() &&
						previousEnd.getTime() > gapStartDate.getTime()
					);
				})
				.map((d) => ({
					activity: d.activity,
					category: d.category,
					startTime: d.startTime,
					endTime: d.endTime,
				}));

			// Call AI to fill gap
			const suggestions = await fillGapWithAI({
				gapStart,
				gapEnd,
				prevActivity: prevActivity
					? {
							activity: prevActivity.activity,
							category: prevActivity.category || "其他",
							endTime: prevActivity.endTime.toISOString(),
						}
					: undefined,
				nextActivity: nextActivity
					? {
							activity: nextActivity.activity,
							category: nextActivity.category || "其他",
							startTime: nextActivity.startTime.toISOString(),
						}
					: undefined,
				recentHistory: relevantHistory,
				defaultBlocks: relevantDefaults,
			});

			return c.json({ success: true, suggestions });
		} catch (error) {
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid input", details: error.issues }, 400);
			}
			console.error("Error filling gap:", error);
			return c.json(
				{
					error: error instanceof Error ? error.message : "Failed to fill gap",
				},
				500,
			);
		}
	})
	.post("/accept", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;
			const userId = session.user.id;

			const body = await c.req.json();
			const { suggestions, date } = AcceptSuggestionsSchema.parse(body);
			const targetDate = parseLocalDate(date);
			if (!targetDate) {
				return c.json({ error: "Invalid date format, expected YYYY-MM-DD" }, 400);
			}

			const normalizedSuggestions: Array<{
				activity: string;
				category: string;
				startTime: Date;
				endTime: Date;
				duration: number;
			}> = [];
			let previousEnd: Date | null = null;
			let previousStartMinutes: number | null = null;

			for (const suggestion of suggestions) {
				const startMinutes = parseMinutes(suggestion.startTime);
				const endMinutes = parseMinutes(suggestion.endTime);

				const startTime = new Date(targetDate);
				startTime.setHours(Math.floor(startMinutes / 60), startMinutes % 60, 0, 0);
				if (
					previousEnd &&
					previousStartMinutes !== null &&
					startMinutes < previousStartMinutes
				) {
					// Move to next day only when time-of-day wraps across midnight.
					while (startTime < previousEnd) {
						startTime.setDate(startTime.getDate() + 1);
					}
				}

				const endTime = new Date(startTime);
				endTime.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0);
				if (endTime <= startTime) {
					endTime.setDate(endTime.getDate() + 1);
				}

				const duration = Math.floor((endTime.getTime() - startTime.getTime()) / 1000 / 60);
				if (duration <= 0 || duration > 24 * 60) {
					return c.json({ error: "AI建议包含无效时间段，请重新生成后重试" }, 400);
				}

				if (previousEnd && startTime < previousEnd) {
					return c.json({ error: "AI建议存在重叠时间段，请重新生成后重试" }, 400);
				}

				normalizedSuggestions.push({
					activity: suggestion.activity,
					category: suggestion.category,
					startTime,
					endTime,
					duration,
				});
				previousEnd = endTime;
				previousStartMinutes = startMinutes;
			}

			// Create time blocks from accepted suggestions atomically.
			const createdBlocks = await db.$transaction(
				normalizedSuggestions.map((suggestion) =>
					db.timeBlock.create({
						data: {
							userId,
							startTime: suggestion.startTime,
							endTime: suggestion.endTime,
							activity: suggestion.activity,
							category: suggestion.category,
							duration: suggestion.duration,
							transcript: "AI补全",
							tags: ["AI补全"],
							isGap: false,
						},
					}),
				),
			);

			return c.json({ success: true, blocks: createdBlocks });
		} catch (error) {
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid input", details: error.issues }, 400);
			}
			console.error("Error accepting suggestions:", error);
			return c.json({ error: "Failed to accept suggestions" }, 500);
		}
	});
