import { Hono } from "hono";
import { db } from "@/lib/db";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";
import { startOfDay, endOfDay, format } from "date-fns";

const ExportRequestSchema = z.object({
	startDate: z.string(),
	endDate: z.string(),
	format: z.enum(["csv", "json"]),
});

export const exportRouter = new Hono().post("/", async (c) => {
	try {
		const sessionOrError = await requireAuth(c);
		if ("status" in sessionOrError) {
			return sessionOrError;
		}
		const session = sessionOrError;
		const userId = session.user.id;

		const body = await c.req.json();
		const { startDate, endDate, format: exportFormat } = ExportRequestSchema.parse(body);

		const start = startOfDay(new Date(startDate));
		const end = endOfDay(new Date(endDate));

		// Get all time blocks in the date range
		const timeBlocks = await db.timeBlock.findMany({
			where: {
				userId,
				startTime: {
					gte: start,
					lte: end,
				},
				isGap: false,
			},
			orderBy: { startTime: "asc" },
		});

		if (exportFormat === "json") {
			// Export as JSON
			const jsonData = timeBlocks.map((block) => ({
				id: block.id,
				date: format(new Date(block.startTime), "yyyy-MM-dd"),
				startTime: format(new Date(block.startTime), "HH:mm"),
				endTime: block.endTime ? format(new Date(block.endTime), "HH:mm") : null,
				duration: block.duration,
				activity: block.activity,
				category: block.category || "",
				tags: block.tags,
				transcript: block.transcript || "",
				createdAt: block.createdAt.toISOString(),
			}));

			return c.json({
				success: true,
				data: jsonData,
				meta: {
					totalRecords: jsonData.length,
					startDate,
					endDate,
					exportedAt: new Date().toISOString(),
				},
			});
		}

		// Export as CSV
		const csvRows = [
			[
				"日期",
				"开始时间",
				"结束时间",
				"时长(分钟)",
				"活动",
				"分类",
				"标签",
				"语音记录",
				"创建时间",
			],
		];

		for (const block of timeBlocks) {
			csvRows.push([
				format(new Date(block.startTime), "yyyy-MM-dd"),
				format(new Date(block.startTime), "HH:mm"),
				block.endTime ? format(new Date(block.endTime), "HH:mm") : "",
				block.duration?.toString() || "",
				block.activity,
				block.category || "",
				block.tags.join("; "),
				block.transcript || "",
				format(block.createdAt, "yyyy-MM-dd HH:mm:ss"),
			]);
		}

		const csvContent = csvRows
			.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
			.join("\n");

		// Add BOM for Excel UTF-8 support
		const bom = "\uFEFF";
		const csvWithBom = bom + csvContent;

		return new Response(csvWithBom, {
			headers: {
				"Content-Type": "text/csv; charset=utf-8",
				"Content-Disposition": `attachment; filename="mindmirror-export-${format(start, "yyyyMMdd")}-${format(end, "yyyyMMdd")}.csv"`,
			},
		});
	} catch (error) {
		if (error instanceof z.ZodError) {
			return c.json({ error: "Invalid input", details: error.issues }, 400);
		}
		console.error("Error exporting data:", error);
		return c.json({ error: "Failed to export data" }, 500);
	}
});
