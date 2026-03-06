import useSWR from "swr";
import { useState } from "react";

interface DefaultTimeBlock {
	id: string;
	startTime: string;
	endTime: string;
	activity: string;
	category: string;
	daysOfWeek: number[];
	isEnabled: boolean;
	createdAt: string;
	updatedAt: string;
}

interface CreateDefaultTimeInput {
	startTime: string;
	endTime: string;
	activity: string;
	category: string;
	daysOfWeek?: number[];
	isEnabled?: boolean;
}

interface UpdateDefaultTimeInput extends Partial<CreateDefaultTimeInput> {}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function useDefaultTimes(userId?: string) {
	const { data, error, mutate } = useSWR<{
		success: boolean;
		defaultTimes: DefaultTimeBlock[];
	}>(userId ? "/api/default-times" : null, fetcher);

	const [isCreating, setIsCreating] = useState(false);
	const [isUpdating, setIsUpdating] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);

	const createDefaultTime = async (input: CreateDefaultTimeInput) => {
		setIsCreating(true);
		try {
			const response = await fetch("/api/default-times", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(input),
			});

			if (!response.ok) {
				throw new Error("Failed to create default time");
			}

			const result = await response.json();
			await mutate();
			return result.defaultTime;
		} finally {
			setIsCreating(false);
		}
	};

	const updateDefaultTime = async (id: string, input: UpdateDefaultTimeInput) => {
		setIsUpdating(true);
		try {
			const response = await fetch(`/api/default-times/${id}`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(input),
			});

			if (!response.ok) {
				throw new Error("Failed to update default time");
			}

			const result = await response.json();
			await mutate();
			return result.defaultTime;
		} finally {
			setIsUpdating(false);
		}
	};

	const deleteDefaultTime = async (id: string) => {
		setIsDeleting(true);
		try {
			const response = await fetch(`/api/default-times/${id}`, {
				method: "DELETE",
			});

			if (!response.ok) {
				throw new Error("Failed to delete default time");
			}

			await mutate();
		} finally {
			setIsDeleting(false);
		}
	};

	return {
		defaultTimes: data?.defaultTimes || [],
		isLoading: !error && !data,
		error: error?.message,
		isCreating,
		isUpdating,
		isDeleting,
		createDefaultTime,
		updateDefaultTime,
		deleteDefaultTime,
		mutate,
	};
}
