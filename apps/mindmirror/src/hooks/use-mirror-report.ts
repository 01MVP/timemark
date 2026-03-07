"use client";

import { format } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import type { MirrorChatMessage, MirrorDailyReport } from "@/types";

interface MirrorReportResponse {
	success: boolean;
	report: MirrorDailyReport | null;
}

interface MirrorChatResponse {
	success: boolean;
	messages: MirrorChatMessage[];
}

export function useMirrorReport(userId?: string, date?: Date) {
	const [report, setReport] = useState<MirrorDailyReport | null>(null);
	const [chatMessages, setChatMessages] = useState<MirrorChatMessage[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [isGenerating, setIsGenerating] = useState(false);
	const [isChatting, setIsChatting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const dateKey = format(date ?? new Date(), "yyyy-MM-dd");

	const fetchReport = useCallback(async () => {
		if (!userId) {
			setIsLoading(false);
			return;
		}

		try {
			setIsLoading(true);
			setError(null);

			const params = new URLSearchParams({
				date: dateKey,
				timezoneOffset: String(new Date().getTimezoneOffset()),
			});

			const response = await fetch(`/api/mirror-reports?${params.toString()}`);
			if (!response.ok) {
				throw new Error("Failed to fetch mirror report");
			}

			const data = (await response.json()) as MirrorReportResponse;
			setReport(data.report ?? null);
		} catch (fetchError) {
			setError(
				fetchError instanceof Error ? fetchError.message : "Failed to fetch mirror report",
			);
		} finally {
			setIsLoading(false);
		}
	}, [userId, dateKey]);

	const generateReport = async (force = false) => {
		if (!userId) {
			return;
		}

		try {
			setIsGenerating(true);
			setError(null);

			const response = await fetch("/api/mirror-reports", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					date: dateKey,
					timezoneOffset: new Date().getTimezoneOffset(),
					force,
				}),
			});

			if (!response.ok) {
				throw new Error("Failed to generate mirror report");
			}

			const data = (await response.json()) as {
				success: boolean;
				report: MirrorDailyReport;
			};

			setReport(data.report);
		} catch (generateError) {
			setError(
				generateError instanceof Error
					? generateError.message
					: "Failed to generate mirror report",
			);
			throw generateError;
		} finally {
			setIsGenerating(false);
		}
	};

	const loadChatMessages = useCallback(
		async (reportId: string) => {
			if (!userId || !reportId) {
				return;
			}

			try {
				const response = await fetch(`/api/mirror-reports/chat/${reportId}`);
				if (!response.ok) {
					throw new Error("Failed to fetch mirror chat");
				}

				const data = (await response.json()) as MirrorChatResponse;
				setChatMessages(data.messages || []);
			} catch (chatError) {
				setError(
					chatError instanceof Error ? chatError.message : "Failed to fetch mirror chat",
				);
			}
		},
		[userId],
	);

	const sendMessage = async (message: string) => {
		if (!userId || !report?.id || !message.trim()) {
			return;
		}

		const optimisticUserMessage: MirrorChatMessage = {
			id: `temp-user-${Date.now()}`,
			role: "user",
			content: message,
			createdAt: new Date().toISOString(),
		};

		setChatMessages((current) => [...current, optimisticUserMessage]);

		try {
			setIsChatting(true);
			setError(null);

			const response = await fetch("/api/mirror-reports/chat", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					reportId: report.id,
					message,
				}),
			});

			if (!response.ok) {
				throw new Error("Failed to send message");
			}

			const data = (await response.json()) as MirrorChatResponse;
			setChatMessages((current) => {
				const withoutTemp = current.filter((item) => item.id !== optimisticUserMessage.id);
				return [...withoutTemp, ...(data.messages || [])];
			});
		} catch (chatError) {
			setChatMessages((current) =>
				current.filter((item) => item.id !== optimisticUserMessage.id),
			);
			setError(chatError instanceof Error ? chatError.message : "Failed to send message");
			throw chatError;
		} finally {
			setIsChatting(false);
		}
	};

	useEffect(() => {
		void fetchReport();
	}, [fetchReport]);

	useEffect(() => {
		if (!report?.id) {
			setChatMessages([]);
			return;
		}

		void loadChatMessages(report.id);
	}, [report?.id, loadChatMessages]);

	return {
		report,
		chatMessages,
		isLoading,
		isGenerating,
		isChatting,
		error,
		fetchReport,
		generateReport,
		sendMessage,
		loadChatMessages,
	};
}
