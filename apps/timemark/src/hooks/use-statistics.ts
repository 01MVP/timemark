import useSWR from "swr";
import { format } from "date-fns";

interface CategoryStats {
	[category: string]: {
		minutes: number;
		count: number;
	};
}

interface ActivityStats {
	activity: string;
	minutes: number;
	count: number;
	category: string;
}

interface DailyStats {
	[date: string]: {
		[category: string]: number;
	};
}

interface LifeWheelScore {
	actual: number;
	ideal: number;
	score: number;
}

interface Statistics {
	totalMinutes: number;
	totalRecords: number;
	categoryStats: CategoryStats;
	topActivities: ActivityStats[];
	dailyStats: DailyStats;
	lifeWheelScores: {
		[dimension: string]: LifeWheelScore;
	};
	completeness: number;
	dateRange: {
		start: string;
		end: string;
		days: number;
	};
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function useStatistics(startDate?: Date, endDate?: Date) {
	const params = new URLSearchParams();
	if (startDate) {
		params.append("startDate", format(startDate, "yyyy-MM-dd"));
	}
	if (endDate) {
		params.append("endDate", format(endDate, "yyyy-MM-dd"));
	}
	params.append("timezoneOffset", new Date().getTimezoneOffset().toString());

	const url = `/api/statistics?${params.toString()}`;

	const { data, error, mutate } = useSWR<{
		success: boolean;
		statistics: Statistics;
	}>(url, fetcher);

	return {
		statistics: data?.statistics,
		isLoading: !error && !data,
		error: error?.message,
		mutate,
	};
}
