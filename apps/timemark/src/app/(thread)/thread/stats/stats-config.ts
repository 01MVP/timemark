export const CATEGORY_COLORS: Record<string, string> = {
	工作: "#b92b27",
	学习: "#3b82f6",
	睡眠: "#6366f1",
	饮食: "#f59e0b",
	运动: "#10b981",
	娱乐: "#facc15",
	社交: "#ec4899",
	通勤: "#6b7280",
	家务: "#14b8a6",
	个人: "#8b5cf6",
	思考: "#9333ea",
	陪伴: "#f97316",
	购物: "#ef4444",
	医疗: "#dc2626",
	其他: "#9ca3af",
};

export const LIFE_WHEEL_DIMENSIONS = [
	{ key: "work", label: "工作" },
	{ key: "study", label: "学习" },
	{ key: "health", label: "健康" },
	{ key: "social", label: "社交" },
	{ key: "entertainment", label: "娱乐" },
	{ key: "family", label: "家庭" },
	{ key: "growth", label: "成长" },
	{ key: "rest", label: "休息" },
] as const;
