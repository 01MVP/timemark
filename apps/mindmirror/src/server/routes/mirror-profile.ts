import { db } from "@/lib/db";
import { Hono } from "hono";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";
import {
	DEFAULT_MIRROR_PRESET_ID,
	MIRROR_PRESETS,
	normalizeMirrorProfile,
} from "../lib/mirror-presets";

const UpdateMirrorProfileSchema = z.object({
	selectedPreset: z.string().min(1).max(64).optional(),
	principles: z.array(z.string().min(1).max(120)).max(20).optional(),
	goals: z.array(z.string().min(1).max(120)).max(20).optional(),
});

function serializeProfile(source: {
	selectedPreset?: string | null;
	principles?: unknown;
	goals?: unknown;
	updatedAt?: Date;
}) {
	const normalized = normalizeMirrorProfile({
		selectedPreset: source.selectedPreset,
		principles: source.principles,
		goals: source.goals,
	});

	return {
		...normalized,
		updatedAt: source.updatedAt ?? null,
	};
}

export const mirrorProfileRouter = new Hono()
	.get("/", async (c) => {
		const sessionOrError = await requireAuth(c);
		if ("status" in sessionOrError) {
			return sessionOrError;
		}

		const userId = sessionOrError.user.id;
		const profile = await db.mirrorProfile.findUnique({
			where: { userId },
			select: {
				selectedPreset: true,
				principles: true,
				goals: true,
				updatedAt: true,
			},
		});

		return c.json({
			success: true,
			presets: MIRROR_PRESETS,
			profile: profile
				? serializeProfile(profile)
				: serializeProfile({
						selectedPreset: DEFAULT_MIRROR_PRESET_ID,
					}),
		});
	})
	.put("/", async (c) => {
		const sessionOrError = await requireAuth(c);
		if ("status" in sessionOrError) {
			return sessionOrError;
		}

		const userId = sessionOrError.user.id;

		let payload: z.infer<typeof UpdateMirrorProfileSchema>;
		try {
			const body = await c.req.json();
			payload = UpdateMirrorProfileSchema.parse(body);
		} catch (error) {
			if (error instanceof z.ZodError) {
				return c.json({ error: "Invalid payload", details: error.issues }, 400);
			}
			return c.json({ error: "Invalid payload" }, 400);
		}

		const existingProfile = await db.mirrorProfile.findUnique({
			where: { userId },
			select: {
				selectedPreset: true,
				principles: true,
				goals: true,
			},
		});

		const shouldResetToPreset =
			typeof payload.selectedPreset === "string" &&
			payload.principles === undefined &&
			payload.goals === undefined;

		const normalized = normalizeMirrorProfile({
			selectedPreset:
				payload.selectedPreset ??
				existingProfile?.selectedPreset ??
				DEFAULT_MIRROR_PRESET_ID,
			principles:
				payload.principles ??
				(shouldResetToPreset ? undefined : existingProfile?.principles),
			goals: payload.goals ?? (shouldResetToPreset ? undefined : existingProfile?.goals),
		});

		const saved = await db.mirrorProfile.upsert({
			where: { userId },
			create: {
				userId,
				selectedPreset: normalized.selectedPreset,
				principles: normalized.principles,
				goals: normalized.goals,
			},
			update: {
				selectedPreset: normalized.selectedPreset,
				principles: normalized.principles,
				goals: normalized.goals,
			},
			select: {
				selectedPreset: true,
				principles: true,
				goals: true,
				updatedAt: true,
			},
		});

		return c.json({
			success: true,
			profile: serializeProfile(saved),
		});
	});
