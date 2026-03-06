import { Hono } from "hono";
import { db } from "@/lib/db";
import { generateObject } from "@community/lib-server/ai";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";
import {
	buildOverlapRangeWhere,
	getLocalDayUtcRange,
	getTodayInTimezone,
	parseDateInputToLocalDate,
	parseTimezoneOffset,
} from "../lib/date-utils";
import { clipBlockToRange } from "../lib/time-block-range";

const ReportSchema = z.object({
	summary: z.string().describe("简短总结，50-100字"),
	highlights: z.array(z.string()).describe("2-3条亮点，每条10-20字"),
	suggestions: z.array(z.string()).describe("1-2条改进建议，每条10-20字"),
});

export const reportsRouter = new Hono()
	.get("/", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError; // Returns 401 error
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const dateStr = c.req.query("date");
			const timezoneOffset = parseTimezoneOffset(c.req.query("timezoneOffset"));

			let targetDate = getTodayInTimezone(timezoneOffset);
			if (dateStr) {
				const parsedDate = parseDateInputToLocalDate(dateStr, timezoneOffset);
				if (!parsedDate) {
					return c.json({ error: "Invalid date format" }, 400);
				}
				targetDate = parsedDate;
			}
			const { dayStartUtc, dayEndUtc } = getLocalDayUtcRange(targetDate, timezoneOffset);

			// Check if report already exists
			const existingReport = await db.dailyReport.findUnique({
				where: {
					userId_date: {
						userId,
						date: targetDate,
					},
				},
			});

			if (existingReport) {
				return c.json({ success: true, report: existingReport });
			}

			// Get all time blocks for the day
			const dbTimeBlocks = await db.timeBlock.findMany({
				where: {
					userId,
					...buildOverlapRangeWhere(dayStartUtc, dayEndUtc),
				},
				orderBy: { startTime: "asc" },
			});

			const timeBlocks = dbTimeBlocks
				.map((block) => {
					const clipped = clipBlockToRange(block, dayStartUtc, dayEndUtc);
					if (!clipped) {
						return null;
					}

					return {
						...block,
						startTime: clipped.startTime,
						endTime: clipped.endTime,
						duration: clipped.duration,
					};
				})
				.filter(
					(
						block,
					): block is (typeof dbTimeBlocks)[number] & {
						endTime: Date;
						duration: number;
					} => block !== null && block.duration > 0,
				);

			if (timeBlocks.length === 0) {
				return c.json({ error: "No time blocks found for this date" }, 404);
			}

			// Calculate statistics
			let totalMinutes = 0;
			let workMinutes = 0;
			let breakMinutes = 0;
			let gapMinutes = 0;

			for (const block of timeBlocks) {
				const duration = block.duration || 0;
				totalMinutes += duration;

				if (block.isGap) {
					gapMinutes += duration;
				} else if (block.category === "工作" || block.category === "学习") {
					workMinutes += duration;
				} else if (block.category === "休息") {
					breakMinutes += duration;
				}
			}

			// Generate AI summary
			const activitiesSummary = timeBlocks
				.filter((b) => !b.isGap)
				.map((b) => `${b.activity} (${b.duration}分钟)`)
				.join(", ");

			const prompt = `
根据以下时间记录，生成一份简洁的日报总结。

日期：${targetDate.toLocaleDateString("zh-CN")}
总时长：${totalMinutes}分钟
工作/学习时长：${workMinutes}分钟
休息时长：${breakMinutes}分钟
空白时长：${gapMinutes}分钟

活动记录：${activitiesSummary}

请生成：
1. 一段简短的总结（50-100字）
2. 2-3条亮点（每条10-20字）
3. 1-2条改进建议（每条10-20字）
`;

			let summary = "今日时间记录已生成";
			let highlights: string[] = ["完成了多项任务"];
			let suggestions: string[] = ["继续保持"];

			try {
				const aiResponse = await generateObject(prompt, {
					schema: ReportSchema,
				});

				const parsedResult = ReportSchema.safeParse(aiResponse.object);
				if (parsedResult.success) {
					const result = parsedResult.data;
					summary = result.summary || summary;
					highlights =
						result.highlights && result.highlights.length > 0
							? result.highlights
							: highlights;
					suggestions =
						result.suggestions && result.suggestions.length > 0
							? result.suggestions
							: suggestions;
				}
			} catch (error) {
				console.error("AI report generation error:", error);
				// Use fallback values already set above
			}

			// Create daily report
			const report = await db.dailyReport.create({
				data: {
					userId,
					date: targetDate,
					totalMinutes,
					workMinutes,
					breakMinutes,
					gapMinutes,
					summary,
					highlights,
					suggestions,
				},
			});

			return c.json({ success: true, report });
		} catch (error) {
			console.error("Error generating daily report:", error);
			return c.json({ error: "Failed to generate daily report" }, 500);
		}
	})
	.delete("/:id", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError; // Returns 401 error
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const id = c.req.param("id");

			// Check if report exists and belongs to user
			const existing = await db.dailyReport.findFirst({
				where: { id, userId },
			});

			if (!existing) {
				return c.json({ error: "Daily report not found" }, 404);
			}

			await db.dailyReport.delete({
				where: { id },
			});

			return c.json({ success: true });
		} catch (error) {
			console.error("Error deleting daily report:", error);
			return c.json({ error: "Failed to delete daily report" }, 500);
		}
	});
