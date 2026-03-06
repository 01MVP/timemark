import { Hono } from "hono";
import { db } from "@/lib/db";
import { subDays } from "date-fns";
import { requireAuth } from "../middleware/auth";
import {
	buildOverlapRangeWhere,
	getLocalDayUtcRange,
	getTodayInTimezone,
	parseDateInputToLocalDate,
	parseTimezoneOffset,
	splitUtcRangeByLocalDay,
} from "../lib/date-utils";
import { clipBlockToRange } from "../lib/time-block-range";

export const statisticsRouter = new Hono().get("/", async (c) => {
	try {
		const sessionOrError = await requireAuth(c);
		if ("status" in sessionOrError) {
			return sessionOrError;
		}
		const session = sessionOrError;

		const userId = session.user.id;
		const startDateStr = c.req.query("startDate");
		const endDateStr = c.req.query("endDate");
		const timezoneOffset = parseTimezoneOffset(c.req.query("timezoneOffset"));

		// Default to last 7 days if not specified
		let endDate = getTodayInTimezone(timezoneOffset);
		if (endDateStr) {
			const parsedEndDate = parseDateInputToLocalDate(endDateStr, timezoneOffset);
			if (!parsedEndDate) {
				return c.json({ error: "Invalid endDate format" }, 400);
			}
			endDate = parsedEndDate;
		}

		let startDate = subDays(endDate, 6);
		if (startDateStr) {
			const parsedStartDate = parseDateInputToLocalDate(startDateStr, timezoneOffset);
			if (!parsedStartDate) {
				return c.json({ error: "Invalid startDate format" }, 400);
			}
			startDate = parsedStartDate;
		}

		if (startDate > endDate) {
			return c.json({ error: "startDate cannot be after endDate" }, 400);
		}
		const { dayStartUtc: rangeStartUtc } = getLocalDayUtcRange(startDate, timezoneOffset);
		const { dayEndUtc: rangeEndUtc } = getLocalDayUtcRange(endDate, timezoneOffset);

		// Get all time blocks in the date range
		const dbTimeBlocks = await db.timeBlock.findMany({
			where: {
				userId,
				...buildOverlapRangeWhere(rangeStartUtc, rangeEndUtc),
			},
			orderBy: { startTime: "asc" },
		});
		const timeBlocks = dbTimeBlocks
			.map((block) => {
				const clipped = clipBlockToRange(block, rangeStartUtc, rangeEndUtc);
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

		// Calculate category statistics
		const categoryStats: Record<string, { minutes: number; count: number }> = {};
		let totalMinutes = 0;
		let totalRecords = 0;

		for (const block of timeBlocks) {
			if (!block.isGap) {
				const duration = block.duration;
				totalMinutes += duration;
				totalRecords++;

				const category = block.category || "其他";
				if (!categoryStats[category]) {
					categoryStats[category] = { minutes: 0, count: 0 };
				}
				categoryStats[category].minutes += duration;
				categoryStats[category].count++;
			}
		}

		// Calculate activity statistics
		const activityStats: Record<string, { minutes: number; count: number; category: string }> =
			{};
		for (const block of timeBlocks) {
			if (!block.isGap) {
				const activity = block.activity;
				if (!activityStats[activity]) {
					activityStats[activity] = {
						minutes: 0,
						count: 0,
						category: block.category || "其他",
					};
				}
				activityStats[activity].minutes += block.duration;
				activityStats[activity].count++;
			}
		}

		// Get top activities
		const topActivities = Object.entries(activityStats)
			.sort(([, a], [, b]) => b.minutes - a.minutes)
			.slice(0, 20)
			.map(([activity, stats]) => ({
				activity,
				...stats,
			}));

		// Calculate daily statistics
		const dailyStats: Record<string, Record<string, number>> = {};
		for (const block of timeBlocks) {
			if (!block.isGap) {
				const category = block.category || "其他";
				const segments = splitUtcRangeByLocalDay(
					block.startTime,
					block.endTime,
					timezoneOffset,
				);
				for (const segment of segments) {
					if (!dailyStats[segment.dateKey]) {
						dailyStats[segment.dateKey] = {};
					}
					dailyStats[segment.dateKey][category] =
						(dailyStats[segment.dateKey][category] || 0) + segment.minutes;
				}
			}
		}

		// Calculate life wheel scores (8 dimensions)
		const lifeWheelCategories = {
			work: { keywords: ["工作", "会议", "项目"], idealMinutes: 480 },
			study: { keywords: ["学习", "阅读", "课程"], idealMinutes: 120 },
			health: { keywords: ["运动", "健身", "瑜伽"], idealMinutes: 60 },
			social: { keywords: ["社交", "聚会", "朋友"], idealMinutes: 120 },
			entertainment: {
				keywords: ["娱乐", "游戏", "电影"],
				idealMinutes: 120,
			},
			family: { keywords: ["家务", "陪伴", "家人"], idealMinutes: 120 },
			growth: { keywords: ["思考", "写作", "规划"], idealMinutes: 60 },
			rest: { keywords: ["睡眠", "午休", "放松"], idealMinutes: 480 },
		};

		const lifeWheelScores: Record<string, { actual: number; ideal: number; score: number }> =
			{};
		const daysInRange =
			Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

		for (const [dimension, config] of Object.entries(lifeWheelCategories)) {
			let actualMinutes = 0;
			for (const block of timeBlocks) {
				if (!block.isGap) {
					const category = block.category || "";
					const activity = block.activity || "";
					if (
						config.keywords.some((kw) => category.includes(kw) || activity.includes(kw))
					) {
						actualMinutes += block.duration;
					}
				}
			}

			const avgActualMinutes = actualMinutes / daysInRange;
			const score = Math.min((avgActualMinutes / config.idealMinutes) * 10, 10);

			lifeWheelScores[dimension] = {
				actual: Math.round(avgActualMinutes),
				ideal: config.idealMinutes,
				score: Math.round(score * 10) / 10,
			};
		}

		// Calculate quality metrics
		const totalDayMinutes = 24 * 60 * daysInRange;
		const recordedMinutes = totalMinutes;
		const completeness = (recordedMinutes / totalDayMinutes) * 100;

		return c.json({
			success: true,
			statistics: {
				totalMinutes,
				totalRecords,
				categoryStats,
				topActivities,
				dailyStats,
				lifeWheelScores,
				completeness: Math.round(completeness * 10) / 10,
				dateRange: {
					start: startDate.toISOString(),
					end: endDate.toISOString(),
					days: daysInRange,
				},
			},
		});
	} catch (error) {
		console.error("Error fetching statistics:", error);
		return c.json({ error: "Failed to fetch statistics" }, 500);
	}
});
