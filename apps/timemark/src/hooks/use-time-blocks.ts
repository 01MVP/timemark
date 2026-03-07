"use client";

import { format } from "date-fns";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Gap, PendingVoiceTranscript, QuickNote, TimeBlock } from "@/types";

interface UseTimeBlocksResult {
	timeBlocks: TimeBlock[];
	gaps: Gap[];
	quickNotes: QuickNote[];
	pendingVoiceTranscripts: PendingVoiceTranscript[];
	isLoading: boolean;
	error: string | null;
	refetch: () => Promise<void>;
	createTimeBlocksBatch: (
		data: Array<{
			startTime: string;
			endTime?: string;
			title?: string;
			activity: string;
			category?: string;
			tags?: string[];
			transcript: string;
			confidence?: number;
		}>,
	) => Promise<void>;
	createTimeBlock: (data: {
		startTime: string;
		endTime?: string;
		title?: string;
		activity: string;
		category?: string;
		tags?: string[];
		transcript: string;
		confidence?: number;
	}) => Promise<void>;
	updateTimeBlock: (
		id: string,
		data: {
			startTime?: string;
			endTime?: string;
			title?: string;
			activity?: string;
			category?: string;
			tags?: string[];
		},
	) => Promise<void>;
	deleteTimeBlock: (id: string) => Promise<void>;
}

interface FetchTimeBlocksOptions {
	showLoading?: boolean;
}

interface TimeBlocksResponse {
	timeBlocks?: TimeBlock[];
	gaps?: Gap[];
	quickNotes?: QuickNote[];
	pendingVoiceTranscripts?: PendingVoiceTranscript[];
}

interface CreateTimeBlockResponse {
	timeBlock?: TimeBlock;
}

interface CreateTimeBlocksBatchResponse {
	timeBlocks?: TimeBlock[];
}

const MIN_GAP_MINUTES = 20;

function toValidDate(value: Date | string | null | undefined): Date | null {
	if (!value) {
		return null;
	}

	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

function sortTimeBlocksByStartTime(blocks: TimeBlock[]): TimeBlock[] {
	return [...blocks].sort((a, b) => {
		const startA = toValidDate(a.startTime)?.getTime() ?? 0;
		const startB = toValidDate(b.startTime)?.getTime() ?? 0;
		return startA - startB;
	});
}

function detectLocalGaps(blocks: TimeBlock[], dayStart: Date, dayEnd: Date): Gap[] {
	const clippedRanges = blocks
		.map((block) => ({
			startTime: toValidDate(block.startTime),
			endTime: toValidDate(block.endTime),
		}))
		.filter(
			(
				range,
			): range is {
				startTime: Date;
				endTime: Date;
			} => range.startTime !== null && range.endTime !== null,
		)
		.map((range) => ({
			startTime: range.startTime > dayStart ? range.startTime : dayStart,
			endTime: range.endTime < dayEnd ? range.endTime : dayEnd,
		}))
		.filter((range) => range.endTime > range.startTime)
		.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

	const result: Gap[] = [];
	let cursor = new Date(dayStart);

	for (const range of clippedRanges) {
		if (range.startTime > cursor) {
			const gapMinutes = (range.startTime.getTime() - cursor.getTime()) / (1000 * 60);
			if (gapMinutes >= MIN_GAP_MINUTES) {
				result.push({
					startTime: new Date(cursor),
					endTime: new Date(range.startTime),
					duration: Math.floor(gapMinutes),
				});
			}
		}

		if (range.endTime > cursor) {
			cursor = new Date(range.endTime);
		}
	}

	if (dayEnd > cursor) {
		const gapMinutes = (dayEnd.getTime() - cursor.getTime()) / (1000 * 60);
		if (gapMinutes >= MIN_GAP_MINUTES) {
			result.push({
				startTime: new Date(cursor),
				endTime: new Date(dayEnd),
				duration: Math.floor(gapMinutes),
			});
		}
	}

	return result;
}

export function useTimeBlocks(userId?: string, date?: Date): UseTimeBlocksResult {
	const [timeBlocks, setTimeBlocks] = useState<TimeBlock[]>([]);
	const [gaps, setGaps] = useState<Gap[]>([]);
	const [quickNotes, setQuickNotes] = useState<QuickNote[]>([]);
	const [pendingVoiceTranscripts, setPendingVoiceTranscripts] = useState<
		PendingVoiceTranscript[]
	>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const effectiveDate = date ?? new Date();
	const dateStr = format(effectiveDate, "yyyy-MM-dd");
	const timezoneOffset = effectiveDate.getTimezoneOffset();

	const dayRange = useMemo(() => {
		const [year, month, day] = dateStr.split("-").map(Number);
		const dayStart = new Date(year, month - 1, day);
		const dayEnd = new Date(dayStart);
		dayEnd.setDate(dayEnd.getDate() + 1);
		return { dayStart, dayEnd };
	}, [dateStr]);

	const applyOptimisticTimeBlocks = useCallback(
		(updater: (current: TimeBlock[]) => TimeBlock[]) => {
			setTimeBlocks((current) => {
				const next = sortTimeBlocksByStartTime(updater(current));
				setGaps(detectLocalGaps(next, dayRange.dayStart, dayRange.dayEnd));
				return next;
			});
		},
		[dayRange.dayStart, dayRange.dayEnd],
	);

	const fetchTimeBlocks = useCallback(
		async (options: FetchTimeBlocksOptions = {}) => {
			const { showLoading = true } = options;

			if (!userId) {
				setIsLoading(false);
				return;
			}

			try {
				if (showLoading) {
					setIsLoading(true);
				}
				setError(null);

				const response = await fetch(
					`/api/time-blocks?date=${dateStr}&timezoneOffset=${timezoneOffset}`,
				);

				if (!response.ok) {
					throw new Error("Failed to fetch time blocks");
				}

				const data = (await response.json()) as TimeBlocksResponse;
				setTimeBlocks(data.timeBlocks || []);
				setGaps(data.gaps || []);
				setQuickNotes(data.quickNotes || []);
				setPendingVoiceTranscripts(data.pendingVoiceTranscripts || []);
			} catch (err) {
				setError(err instanceof Error ? err.message : "Unknown error");
			} finally {
				if (showLoading) {
					setIsLoading(false);
				}
			}
		},
		[userId, dateStr, timezoneOffset],
	);

	const refetch = useCallback(async () => {
		await fetchTimeBlocks({ showLoading: false });
	}, [fetchTimeBlocks]);

	const createTimeBlocksBatch = async (
		data: Array<{
			startTime: string;
			endTime?: string;
			title?: string;
			activity: string;
			category?: string;
			tags?: string[];
			transcript: string;
			confidence?: number;
		}>,
	) => {
		const response = await fetch("/api/time-blocks/batch", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ timeBlocks: data }),
		});

		if (!response.ok) {
			throw new Error("Failed to create time blocks");
		}

		const payload = (await response.json()) as CreateTimeBlocksBatchResponse;
		const nextTimeBlocks = payload.timeBlocks ?? [];
		if (nextTimeBlocks.length > 0) {
			applyOptimisticTimeBlocks((current) => [...current, ...nextTimeBlocks]);
		}

		void fetchTimeBlocks({ showLoading: false });
	};

	useEffect(() => {
		void fetchTimeBlocks();
	}, [fetchTimeBlocks]);

	const createTimeBlock = async (data: {
		startTime: string;
		endTime?: string;
		title?: string;
		activity: string;
		category?: string;
		tags?: string[];
		transcript: string;
		confidence?: number;
	}) => {
		const response = await fetch("/api/time-blocks", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(data),
		});

		if (!response.ok) {
			throw new Error("Failed to create time block");
		}

		const payload = (await response.json()) as CreateTimeBlockResponse;
		if (payload.timeBlock) {
			const nextTimeBlock = payload.timeBlock;
			applyOptimisticTimeBlocks((current) => [...current, nextTimeBlock]);
		}

		void fetchTimeBlocks({ showLoading: false });
	};

	const updateTimeBlock = async (
		id: string,
		data: {
			startTime?: string;
			endTime?: string;
			title?: string;
			activity?: string;
			category?: string;
			tags?: string[];
		},
	) => {
		const response = await fetch(`/api/time-blocks/${id}`, {
			method: "PATCH",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(data),
		});

		if (!response.ok) {
			throw new Error("Failed to update time block");
		}

		const payload = (await response.json()) as CreateTimeBlockResponse;
		if (payload.timeBlock) {
			const nextTimeBlock = payload.timeBlock;
			applyOptimisticTimeBlocks((current) => {
				let replaced = false;
				const next = current.map((block) => {
					if (block.id !== id) {
						return block;
					}
					replaced = true;
					return nextTimeBlock;
				});

				return replaced ? next : [...next, nextTimeBlock];
			});
		}

		void fetchTimeBlocks({ showLoading: false });
	};

	const deleteTimeBlock = async (id: string) => {
		const response = await fetch(`/api/time-blocks/${id}`, {
			method: "DELETE",
		});

		if (!response.ok) {
			throw new Error("Failed to delete time block");
		}

		applyOptimisticTimeBlocks((current) => current.filter((block) => block.id !== id));

		void fetchTimeBlocks({ showLoading: false });
	};

	return {
		timeBlocks,
		gaps,
		quickNotes,
		pendingVoiceTranscripts,
		isLoading,
		error,
		refetch,
		createTimeBlocksBatch,
		createTimeBlock,
		updateTimeBlock,
		deleteTimeBlock,
	};
}
