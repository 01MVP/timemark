export interface MirrorPreset {
	id: string;
	name: string;
	description: string;
	principles: string[];
	goals: string[];
}

export const DEFAULT_MIRROR_PRESET_ID = "ideal-life";

export const MIRROR_PRESETS: MirrorPreset[] = [
	{
		id: "ideal-life",
		name: "理想人生基线",
		description: "兼顾成长、关系、健康与长期主义的默认模板。",
		principles: [
			"对自己诚实，不逃避真正的感受",
			"先做重要而不紧急的事",
			"关系质量比社交数量更重要",
			"身体状态决定精神上限",
			"每天复盘一次，持续微调",
		],
		goals: [
			"每天至少完成一件高价值深度工作",
			"每天留出30分钟独处反思",
			"每周至少三次运动或主动恢复",
		],
	},
	{
		id: "naval-lite",
		name: "纳瓦尔简版",
		description: "聚焦杠杆、判断力与长期复利的个人原则集合。",
		principles: [
			"为长期复利而行动，不做短期透支",
			"建立可复制的杠杆，而非重复卖时间",
			"独立思考，不被噪音带节奏",
			"用真实作品积累声誉资产",
			"保持心智清晰，情绪不过度反应",
		],
		goals: [
			"每天产出可积累的作品或知识资产",
			"减少低价值应激决策",
			"每周推进一个长期项目里程碑",
		],
	},
	{
		id: "self-compassion",
		name: "温和成长",
		description: "降低内耗，提升情绪稳定与自我接纳。",
		principles: [
			"允许情绪出现，但不被情绪控制",
			"先照顾能量，再追求效率",
			"用建设性语言与自己对话",
			"小步前进胜过完美拖延",
			"需要帮助时主动求助",
		],
		goals: [
			"每天识别并记录一次情绪触发点",
			"每天完成一个可落地的小行动",
			"每周安排一次深度休息时段",
		],
	},
];

function normalizeArray(input: unknown, limit = 12): string[] {
	if (!Array.isArray(input)) {
		return [];
	}

	const values = input
		.map((value) => (typeof value === "string" ? value.trim() : ""))
		.filter((value) => value.length > 0)
		.slice(0, limit);

	return Array.from(new Set(values));
}

export function getMirrorPresetById(presetId: string | null | undefined) {
	if (!presetId) {
		return MIRROR_PRESETS[0];
	}

	return MIRROR_PRESETS.find((preset) => preset.id === presetId) ?? MIRROR_PRESETS[0];
}

export function normalizeMirrorProfile(payload: {
	selectedPreset?: string | null;
	principles?: unknown;
	goals?: unknown;
}) {
	const preset = getMirrorPresetById(payload.selectedPreset);
	const customPrinciples = normalizeArray(payload.principles, 16);
	const customGoals = normalizeArray(payload.goals, 16);

	return {
		selectedPreset: preset.id,
		principles: customPrinciples.length > 0 ? customPrinciples : [...preset.principles],
		goals: customGoals.length > 0 ? customGoals : [...preset.goals],
	};
}
