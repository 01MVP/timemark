import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export function formatDuration(minutes: number): string {
	const hours = Math.floor(minutes / 60);
	const mins = minutes % 60;
	if (hours === 0) return `${mins}分钟`;
	if (mins === 0) return `${hours}小时`;
	return `${hours}小时${mins}分钟`;
}

export function formatTime(date: Date): string {
	return date.toLocaleTimeString("zh-CN", {
		hour: "numeric",
		minute: "2-digit",
		hour12: true,
	});
}
