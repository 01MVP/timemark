"use client";

import { useState } from "react";
import { format } from "date-fns";

interface DailyReport {
	id: string;
	userId: string;
	date: Date;
	totalMinutes: number;
	workMinutes: number;
	breakMinutes: number;
	gapMinutes: number;
	summary: string;
	highlights: string[];
	suggestions: string[];
	createdAt: Date;
	updatedAt: Date;
}

interface UseDailyReportResult {
	report: DailyReport | null;
	loading: boolean;
	error: string | null;
	generateReport: () => Promise<void>;
	deleteReport: () => Promise<void>;
}

export function useDailyReport(userId?: string, date?: Date): UseDailyReportResult {
	const [report, setReport] = useState<DailyReport | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const generateReport = async () => {
		if (!userId) {
			return;
		}

		try {
			setLoading(true);
			setError(null);

			const params = new URLSearchParams();
			params.append("timezoneOffset", new Date().getTimezoneOffset().toString());
			if (date) {
				params.append("date", format(date, "yyyy-MM-dd"));
			}
			const response = await fetch(`/api/reports?${params.toString()}`);

			if (!response.ok) {
				throw new Error("Failed to generate report");
			}

			const data = await response.json();
			setReport(data.report);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unknown error");
		} finally {
			setLoading(false);
		}
	};

	const deleteReport = async () => {
		if (!report) return;

		try {
			setLoading(true);
			setError(null);

			const response = await fetch(`/api/reports/${report.id}`, {
				method: "DELETE",
			});

			if (!response.ok) {
				throw new Error("Failed to delete report");
			}

			setReport(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unknown error");
		} finally {
			setLoading(false);
		}
	};

	return {
		report,
		loading,
		error,
		generateReport,
		deleteReport,
	};
}
