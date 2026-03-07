"use client";

import { useCallback, useEffect, useState } from "react";
import type { MirrorPreset, MirrorProfile } from "@/types";

interface MirrorProfileResponse {
	success: boolean;
	presets: MirrorPreset[];
	profile: MirrorProfile;
}

interface MirrorProfileUpdatePayload {
	selectedPreset?: string;
	principles?: string[];
	goals?: string[];
}

export function useMirrorProfile(userId?: string) {
	const [presets, setPresets] = useState<MirrorPreset[]>([]);
	const [profile, setProfile] = useState<MirrorProfile | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const fetchProfile = useCallback(async () => {
		if (!userId) {
			setIsLoading(false);
			return;
		}

		try {
			setIsLoading(true);
			setError(null);

			const response = await fetch("/api/mirror-profile", {
				method: "GET",
			});

			if (!response.ok) {
				throw new Error("Failed to fetch mirror profile");
			}

			const data = (await response.json()) as MirrorProfileResponse;
			setPresets(data.presets || []);
			setProfile(data.profile || null);
		} catch (fetchError) {
			setError(
				fetchError instanceof Error ? fetchError.message : "Failed to fetch mirror profile",
			);
		} finally {
			setIsLoading(false);
		}
	}, [userId]);

	useEffect(() => {
		void fetchProfile();
	}, [fetchProfile]);

	const updateProfile = async (payload: MirrorProfileUpdatePayload) => {
		if (!userId) {
			return;
		}

		try {
			setIsSaving(true);
			setError(null);

			const response = await fetch("/api/mirror-profile", {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(payload),
			});

			if (!response.ok) {
				throw new Error("Failed to update mirror profile");
			}

			const data = (await response.json()) as {
				success: boolean;
				profile: MirrorProfile;
			};
			setProfile(data.profile);
		} catch (updateError) {
			setError(
				updateError instanceof Error
					? updateError.message
					: "Failed to update mirror profile",
			);
			throw updateError;
		} finally {
			setIsSaving(false);
		}
	};

	return {
		presets,
		profile,
		isLoading,
		isSaving,
		error,
		fetchProfile,
		updateProfile,
	};
}
