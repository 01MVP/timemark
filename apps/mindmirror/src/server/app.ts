import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { voiceRouter } from "./routes/voice";
import { timeBlocksRouter } from "./routes/time-blocks";
import { reportsRouter } from "./routes/reports";
import { defaultTimesRouter } from "./routes/default-times";
import { statisticsRouter } from "./routes/statistics";
import { gapFillerRouter } from "./routes/gap-filler";
import { exportRouter } from "./routes/export";
import { mirrorProfileRouter } from "./routes/mirror-profile";
import { mirrorReportsRouter } from "./routes/mirror-reports";

const app = new Hono()
	.basePath("/api")
	.use("*", logger())
	.use(
		"*",
		cors({
			origin: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001",
			credentials: true,
		}),
	)
	.route("/voice", voiceRouter)
	.route("/time-blocks", timeBlocksRouter)
	.route("/reports", reportsRouter)
	.route("/default-times", defaultTimesRouter)
	.route("/statistics", statisticsRouter)
	.route("/gap-filler", gapFillerRouter)
	.route("/export", exportRouter)
	.route("/mirror-profile", mirrorProfileRouter)
	.route("/mirror-reports", mirrorReportsRouter);

export default app;
export type AppType = typeof app;
