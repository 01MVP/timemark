import { handle } from "hono/vercel";
import app from "@/server/app";

export const runtime = "nodejs";

const handler = handle(app);

export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
