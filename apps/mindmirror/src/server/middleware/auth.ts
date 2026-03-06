import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Context } from "hono";

export async function getSession(c: Context) {
	const session = await auth.api.getSession({
		headers: c.req.raw.headers,
	});

	return session;
}

export async function requireAuth(c: Context) {
	const session = await getSession(c);

	if (!session?.user) {
		return c.json({ error: "Unauthorized" }, 401);
	}

	try {
		const userId = session.user.id;
		const fallbackPhone = `virtual:${userId}`;
		const userName = session.user.name?.trim() || "User";
		await db.user.upsert({
			where: { id: userId },
			create: {
				id: userId,
				name: userName,
				email: session.user.email ?? null,
				phoneNumber: fallbackPhone,
				phoneNumberVerified: false,
			},
			update: {
				name: userName,
				email: session.user.email ?? null,
			},
		});
	} catch (error) {
		console.error("Failed to sync auth user to time_tracker schema:", error);
		return c.json({ error: "用户数据同步失败，请重试" }, 500);
	}

	return session;
}
