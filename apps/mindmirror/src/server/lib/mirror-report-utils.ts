export interface MirrorSourceTimeBlock {
	startTime: Date;
	endTime: Date;
	duration: number | null;
	activity: string;
	category: string | null;
	isGap: boolean;
}

export interface MirrorTimeDistributionItem {
	category: string;
	minutes: number;
	percentage: number;
}

const MAX_DISTRIBUTION_ITEMS = 6;

function resolveDurationMinutes(block: MirrorSourceTimeBlock): number {
	if (typeof block.duration === "number" && Number.isFinite(block.duration)) {
		return Math.max(0, Math.floor(block.duration));
	}

	const computed = (block.endTime.getTime() - block.startTime.getTime()) / (1000 * 60);
	return Math.max(0, Math.floor(computed));
}

export function buildTimeDistribution(timeBlocks: MirrorSourceTimeBlock[]): {
	totalMinutes: number;
	items: MirrorTimeDistributionItem[];
} {
	const summaryByCategory = new Map<string, number>();

	for (const block of timeBlocks) {
		const minutes = resolveDurationMinutes(block);
		if (minutes <= 0) {
			continue;
		}

		const category = block.isGap ? "空白" : block.category?.trim() || "未分类";
		summaryByCategory.set(category, (summaryByCategory.get(category) ?? 0) + minutes);
	}

	const sorted = Array.from(summaryByCategory.entries())
		.map(([category, minutes]) => ({ category, minutes }))
		.sort((a, b) => b.minutes - a.minutes);

	if (sorted.length === 0) {
		return {
			totalMinutes: 0,
			items: [],
		};
	}

	const leading = sorted.slice(0, MAX_DISTRIBUTION_ITEMS);
	const trailing = sorted.slice(MAX_DISTRIBUTION_ITEMS);
	if (trailing.length > 0) {
		const othersMinutes = trailing.reduce((total, item) => total + item.minutes, 0);
		leading.push({ category: "其他", minutes: othersMinutes });
	}

	const totalMinutes = leading.reduce((sum, item) => sum + item.minutes, 0);

	return {
		totalMinutes,
		items: leading.map((item) => ({
			category: item.category,
			minutes: item.minutes,
			percentage:
				totalMinutes > 0 ? Number(((item.minutes / totalMinutes) * 100).toFixed(1)) : 0,
		})),
	};
}
