import { Hono } from "hono";
import { db } from "@/lib/db";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseMinutes(value: string): number {
	const [hour, minute] = value.split(":").map(Number);
	return hour * 60 + minute;
}

const BaseDefaultTimeSchema = z.object({
	startTime: z.string().regex(TIME_PATTERN, "Time must be HH:mm"),
	endTime: z.string().regex(TIME_PATTERN, "Time must be HH:mm"),
	activity: z.string().min(1),
	category: z.string().min(1),
	daysOfWeek: z.array(z.number().min(0).max(6)).default([]),
	isEnabled: z.boolean().default(true),
});

const CreateDefaultTimeSchema = BaseDefaultTimeSchema.refine(
	(data) => parseMinutes(data.startTime) !== parseMinutes(data.endTime),
	{
		message: "startTime and endTime cannot be the same",
		path: ["endTime"],
	},
);

const UpdateDefaultTimeSchema = BaseDefaultTimeSchema.partial();

export const defaultTimesRouter = new Hono()
	.get("/", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;

			const userId = session.user.id;

			const defaultTimes = await db.defaultTimeBlock.findMany({
				where: { userId },
				orderBy: { startTime: "asc" },
			});

			return c.json({ success: true, defaultTimes });
		} catch (error) {
			console.error("Error fetching default times:", error);
			return c.json({ error: "Failed to fetch default times" }, 500);
		}
	})
	.post("/", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const body = await c.req.json();
			const data = CreateDefaultTimeSchema.parse(body);

			const defaultTime = await db.defaultTimeBlock.create({
				data: {
					userId,
					...data,
				},
			});

			return c.json({ success: true, defaultTime });
		} catch (error) {
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid input", details: error.issues }, 400);
			}
			console.error("Error creating default time:", error);
			return c.json({ error: "Failed to create default time" }, 500);
		}
	})
	.patch("/:id", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const id = c.req.param("id");
			const body = await c.req.json();
			const data = UpdateDefaultTimeSchema.parse(body);

			// Check if default time exists and belongs to user
			const existing = await db.defaultTimeBlock.findFirst({
				where: { id, userId },
			});

			if (!existing) {
				return c.json({ error: "Default time not found" }, 404);
			}
			const nextStartTime = data.startTime ?? existing.startTime;
			const nextEndTime = data.endTime ?? existing.endTime;
			if (parseMinutes(nextStartTime) === parseMinutes(nextEndTime)) {
				return c.json({ error: "startTime and endTime cannot be the same" }, 400);
			}

			const defaultTime = await db.defaultTimeBlock.update({
				where: { id },
				data,
			});

			return c.json({ success: true, defaultTime });
		} catch (error) {
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid input", details: error.issues }, 400);
			}
			console.error("Error updating default time:", error);
			return c.json({ error: "Failed to update default time" }, 500);
		}
	})
	.delete("/:id", async (c) => {
		try {
			const sessionOrError = await requireAuth(c);
			if ("status" in sessionOrError) {
				return sessionOrError;
			}
			const session = sessionOrError;

			const userId = session.user.id;
			const id = c.req.param("id");

			// Check if default time exists and belongs to user
			const existing = await db.defaultTimeBlock.findFirst({
				where: { id, userId },
			});

			if (!existing) {
				return c.json({ error: "Default time not found" }, 404);
			}

			await db.defaultTimeBlock.delete({
				where: { id },
			});

			return c.json({ success: true });
		} catch (error) {
			console.error("Error deleting default time:", error);
			return c.json({ error: "Failed to delete default time" }, 500);
		}
	});
