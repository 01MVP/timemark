import { generateObject } from "@community/lib-server/ai";
import { z } from "zod";
import {
	buildTimeDistribution,
	type MirrorSourceTimeBlock,
	type MirrorTimeDistributionItem,
} from "./mirror-report-utils";

export { buildTimeDistribution };
export type { MirrorSourceTimeBlock, MirrorTimeDistributionItem };

export interface MirrorSourceTranscript {
	transcript: string;
	createdAt: Date;
}

export interface MirrorPrincipleAlignmentItem {
	principle: string;
	score: number;
	evidence: string;
	suggestion: string;
}

export interface MirrorGeneratedReport {
	summary: string;
	mirrorInsight: string;
	keyIssues: string[];
	suggestions: string[];
	chatStarter: string;
	principleAlignment: MirrorPrincipleAlignmentItem[];
	timeDistribution: MirrorTimeDistributionItem[];
	totalMinutes: number;
	sourceTranscriptCount: number;
	sourceTimeBlockCount: number;
}

interface MirrorReportInput {
	targetDate: Date;
	timeBlocks: MirrorSourceTimeBlock[];
	transcripts: MirrorSourceTranscript[];
	principles: string[];
	goals: string[];
}

const PrincipleAlignmentSchema = z.object({
	principle: z.string().min(2).max(120),
	score: z.number().int().min(0).max(100),
	evidence: z.string().min(4).max(200),
	suggestion: z.string().min(4).max(160),
});

const MirrorReportSchema = z.object({
	summary: z.string().min(20).max(400),
	mirrorInsight: z.string().min(20).max(420),
	keyIssues: z.array(z.string().min(2).max(120)).max(5),
	suggestions: z.array(z.string().min(2).max(120)).max(5),
	chatStarter: z.string().min(10).max(200),
	principleAlignment: z.array(PrincipleAlignmentSchema).max(8),
});

function normalizeStringList(values: string[], fallback: string[]) {
	const list = values.map((value) => value.trim()).filter((value) => value.length > 0);

	if (list.length > 0) {
		return Array.from(new Set(list));
	}

	return [...fallback];
}

function clampScore(score: number): number {
	if (!Number.isFinite(score)) {
		return 0;
	}

	if (score < 0) {
		return 0;
	}

	if (score > 100) {
		return 100;
	}

	return Math.round(score);
}

function buildTimeDistributionText(items: MirrorTimeDistributionItem[]) {
	if (items.length === 0) {
		return "暂无可计算的时间分布";
	}

	return items
		.map((item) => `${item.category}: ${item.minutes}分钟 (${item.percentage}%)`)
		.join("；");
}

function buildActivityText(timeBlocks: MirrorSourceTimeBlock[]) {
	const blocks = timeBlocks
		.filter((block) => !block.isGap)
		.slice(0, 16)
		.map((block) => {
			const minutes =
				typeof block.duration === "number" && Number.isFinite(block.duration)
					? Math.max(0, Math.floor(block.duration))
					: Math.max(
							0,
							Math.floor(
								(block.endTime.getTime() - block.startTime.getTime()) / (1000 * 60),
							),
						);
			const startHour = block.startTime.getHours().toString().padStart(2, "0");
			const startMinute = block.startTime.getMinutes().toString().padStart(2, "0");
			return `${startHour}:${startMinute} ${block.activity} (${minutes}分钟)`;
		});

	if (blocks.length === 0) {
		return "暂无结构化活动记录";
	}

	return blocks.join("\n");
}

function buildTranscriptText(transcripts: MirrorSourceTranscript[]) {
	const rows = transcripts
		.slice(0, 8)
		.map((item) => item.transcript.trim())
		.filter((item) => item.length > 0);

	if (rows.length === 0) {
		return "暂无额外语音反思文本";
	}

	return rows.join("\n");
}

function buildFallbackAlignment(principles: string[]): MirrorPrincipleAlignmentItem[] {
	return principles.slice(0, 5).map((principle) => ({
		principle,
		score: 62,
		evidence: "今天的记录样本偏少，暂用基础评估。",
		suggestion: "明天补充1-2条更具体的行动与情绪线索。",
	}));
}

function normalizeAlignment(
	alignments: Array<z.infer<typeof PrincipleAlignmentSchema>>,
	principles: string[],
): MirrorPrincipleAlignmentItem[] {
	const fallbackPrinciples = principles.slice(0, 6);
	if (alignments.length === 0) {
		return buildFallbackAlignment(fallbackPrinciples);
	}

	const cleaned = alignments
		.map((item) => ({
			principle: item.principle.trim(),
			score: clampScore(item.score),
			evidence: item.evidence.trim(),
			suggestion: item.suggestion.trim(),
		}))
		.filter(
			(item) =>
				item.principle.length > 0 && item.evidence.length > 0 && item.suggestion.length > 0,
		);

	if (cleaned.length > 0) {
		return cleaned;
	}

	return buildFallbackAlignment(fallbackPrinciples);
}

function buildPrompt(input: {
	targetDate: Date;
	principles: string[];
	goals: string[];
	timeDistributionText: string;
	activitiesText: string;
	transcriptsText: string;
	totalMinutes: number;
}) {
	const dateLabel = input.targetDate.toLocaleDateString("zh-CN", {
		year: "numeric",
		month: "long",
		day: "numeric",
		weekday: "long",
	});

	return `你是“心镜”App的反思教练。请根据用户当天语音记录，输出温和但诚实的心理反思报告。

【输出要求】
1) summary：80-140字，概括今天状态与节奏。
2) mirrorInsight：80-160字，像镜子一样指出用户可能忽略的真实心理模式。
3) keyIssues：2-4条，描述用户今天最关键的内在冲突/风险。
4) suggestions：2-4条，必须可执行、可在明天完成。
5) chatStarter：1句可继续对话的问题，引导深入自我探索。
6) principleAlignment：针对用户原则输出评估，每条包含 principle, score(0-100), evidence, suggestion。

【用户原则】
${input.principles.map((item, index) => `${index + 1}. ${item}`).join("\n")}

【用户目标】
${input.goals.map((item, index) => `${index + 1}. ${item}`).join("\n")}

【日期】
${dateLabel}

【时间分布】
${input.timeDistributionText}

【结构化活动】
${input.activitiesText}

【语音反思原文（节选）】
${input.transcriptsText}

【总有效记录时长】
${input.totalMinutes} 分钟

要求：避免空泛鸡汤，必须紧扣输入信息。语气真诚、具体、不过度评判。`;
}

function buildFallbackReport(
	principles: string[],
	timeDistribution: MirrorTimeDistributionItem[],
	totalMinutes: number,
): Omit<MirrorGeneratedReport, "sourceTranscriptCount" | "sourceTimeBlockCount"> {
	const hasRecords = totalMinutes > 0;

	return {
		summary: hasRecords
			? `今天记录了 ${totalMinutes} 分钟的生活轨迹。整体节奏有起伏，建议把重点放在最重要的一件事上，并保留恢复空间。`
			: "今天的有效记录偏少，暂时无法完整还原你的心路历程。",
		mirrorInsight: hasRecords
			? "你在执行层面有行动，但内在需求和外部节奏之间仍有拉扯。先确认“我真正想靠近的状态”，再决定明天的优先级。"
			: "当记录不足时，往往意味着你在忙着应对，而不是停下来理解自己。哪怕用一分钟描述感受，也能帮助你重新看见自己。",
		keyIssues: hasRecords
			? ["节奏切换较频繁", "高价值目标与即时事务存在竞争"]
			: ["数据不足", "自我观察中断"],
		suggestions: hasRecords
			? ["明天开始前，先写下最重要的1个目标", "睡前用语音补充一条情绪与触发事件"]
			: ["明天至少录制1条包含‘事件+情绪+想法’的语音", "晚间固定一个2分钟复盘时段"],
		chatStarter: "如果只能先改变一个习惯，你最想先改变哪一件事？",
		principleAlignment: buildFallbackAlignment(principles),
		timeDistribution,
		totalMinutes,
	};
}

export async function generateMirrorReport(
	input: MirrorReportInput,
): Promise<MirrorGeneratedReport> {
	const normalizedPrinciples = normalizeStringList(input.principles, [
		"对自己诚实，不逃避真正感受",
		"先做重要而不紧急的事",
	]);
	const normalizedGoals = normalizeStringList(input.goals, ["每天完成一件高价值行动"]);

	const distribution = buildTimeDistribution(input.timeBlocks);
	const prompt = buildPrompt({
		targetDate: input.targetDate,
		principles: normalizedPrinciples,
		goals: normalizedGoals,
		timeDistributionText: buildTimeDistributionText(distribution.items),
		activitiesText: buildActivityText(input.timeBlocks),
		transcriptsText: buildTranscriptText(input.transcripts),
		totalMinutes: distribution.totalMinutes,
	});

	const fallback = buildFallbackReport(
		normalizedPrinciples,
		distribution.items,
		distribution.totalMinutes,
	);

	try {
		const aiResponse = await generateObject(prompt, {
			schema: MirrorReportSchema,
			temperature: 0.4,
			maxOutputTokens: 1200,
		});

		const parsed = MirrorReportSchema.safeParse(aiResponse.object);
		if (!parsed.success) {
			return {
				...fallback,
				sourceTranscriptCount: input.transcripts.length,
				sourceTimeBlockCount: input.timeBlocks.length,
			};
		}

		const report = parsed.data;

		return {
			summary: report.summary,
			mirrorInsight: report.mirrorInsight,
			keyIssues: report.keyIssues,
			suggestions: report.suggestions,
			chatStarter: report.chatStarter,
			principleAlignment: normalizeAlignment(report.principleAlignment, normalizedPrinciples),
			timeDistribution: distribution.items,
			totalMinutes: distribution.totalMinutes,
			sourceTranscriptCount: input.transcripts.length,
			sourceTimeBlockCount: input.timeBlocks.length,
		};
	} catch (error) {
		console.error("Failed to generate mirror report:", error);
		return {
			...fallback,
			sourceTranscriptCount: input.transcripts.length,
			sourceTimeBlockCount: input.timeBlocks.length,
		};
	}
}
