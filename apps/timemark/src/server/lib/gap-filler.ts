import { generateObject } from "@community/lib-server/ai";
import { z } from "zod";
import type { TimeBlock } from "@/types";

const GapSuggestionSchema = z.object({
	suggestions: z.array(
		z.object({
			startTime: z.string().describe("开始时间，格式 HH:mm"),
			endTime: z.string().describe("结束时间，格式 HH:mm"),
			activity: z.string().describe("活动名称"),
			category: z.string().describe("分类"),
			confidence: z.number().min(0).max(1).describe("置信度，0-1之间"),
			reasoning: z.string().describe("推测理由"),
		}),
	),
});

interface GapFillerInput {
	gapStart: string; // ISO string
	gapEnd: string; // ISO string
	prevActivity?: {
		activity: string;
		category: string;
		endTime: string;
	};
	nextActivity?: {
		activity: string;
		category: string;
		startTime: string;
	};
	recentHistory: Array<{
		activity: string;
		category: string;
		startTime: string;
		endTime: string;
	}>;
	defaultBlocks: Array<{
		activity: string;
		category: string;
		startTime: string;
		endTime: string;
	}>;
}

export async function fillGapWithAI(input: GapFillerInput) {
	const gapStartDate = new Date(input.gapStart);
	const gapEndDate = new Date(input.gapEnd);

	// Determine time of day
	const hour = gapStartDate.getHours();
	let timeOfDay = "其他时段";
	if (hour >= 6 && hour < 9) timeOfDay = "早上";
	else if (hour >= 9 && hour < 12) timeOfDay = "上午";
	else if (hour >= 12 && hour < 14) timeOfDay = "中午";
	else if (hour >= 14 && hour < 18) timeOfDay = "下午";
	else if (hour >= 18 && hour < 22) timeOfDay = "晚上";
	else if (hour >= 22 || hour < 6) timeOfDay = "深夜";

	// Format gap duration
	const gapMinutes = Math.floor((gapEndDate.getTime() - gapStartDate.getTime()) / 1000 / 60);
	const gapHours = Math.floor(gapMinutes / 60);
	const gapMins = gapMinutes % 60;

	// Build context for AI
	const prevContext = input.prevActivity
		? `前一个活动：${input.prevActivity.activity} (${input.prevActivity.category})，结束于 ${new Date(input.prevActivity.endTime).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}`
		: "这是当天的第一个时间段";

	const nextContext = input.nextActivity
		? `后一个活动：${input.nextActivity.activity} (${input.nextActivity.category})，开始于 ${new Date(input.nextActivity.startTime).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}`
		: "这是当天的最后一个时间段";

	const historyContext =
		input.recentHistory.length > 0
			? `用户最近7天在相似时段的活动：\n${input.recentHistory
					.map(
						(h) =>
							`- ${new Date(h.startTime).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })} - ${new Date(h.endTime).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}: ${h.activity} (${h.category})`,
					)
					.join("\n")}`
			: "暂无历史记录";

	const defaultContext =
		input.defaultBlocks.length > 0
			? `用户设置的默认时间块：\n${input.defaultBlocks
					.map((d) => `- ${d.startTime} - ${d.endTime}: ${d.activity} (${d.category})`)
					.join("\n")}`
			: "用户未设置默认时间块";

	const prompt = `你是一个时间管理助手，需要根据用户的时间记录推测空白时间段可能做的活动。

**时间间隙信息：**
- 开始时间：${gapStartDate.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
- 结束时间：${gapEndDate.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
- 时长：${gapHours > 0 ? `${gapHours}小时` : ""}${gapMins}分钟
- 时间段：${timeOfDay}

**上下文信息：**
${prevContext}
${nextContext}

**历史习惯：**
${historyContext}

**默认设置：**
${defaultContext}

**任务要求：**
1. 根据时间段、前后活动、历史习惯和默认设置，推测1-3个可能的时间块
2. 每个时间块必须在间隙范围内（${gapStartDate.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })} - ${gapEndDate.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}）
3. 时间块之间不能重叠，且应该填满整个间隙
4. 活动名称要具体（如"午餐"而不是"吃饭"）
5. 分类必须从以下选项中选择：工作、学习、睡眠、饮食、运动、娱乐、社交、通勤、家务、个人、思考、陪伴、购物、医疗、其他
6. 置信度基于推测的可靠程度（0.8+表示很有把握，0.5-0.8表示较有把握，0.5以下表示不太确定）
7. 提供简短的推测理由

**常见时间段活动参考：**
- 早上(6-9点)：起床、洗漱、早餐、通勤
- 上午(9-12点)：工作、学习、会议
- 中午(12-14点)：午餐、午休
- 下午(14-18点)：工作、学习、会议
- 晚上(18-22点)：晚餐、运动、娱乐、社交
- 深夜(22-6点)：睡眠、休息

请返回推测结果。`;

	try {
		const result = await generateObject(prompt, {
			schema: GapSuggestionSchema,
		});

		const parsedResult = GapSuggestionSchema.safeParse(result.object);
		if (!parsedResult.success) {
			console.error("AI gap filling schema validation failed:", parsedResult.error);
			throw new Error("AI推测失败，请稍后重试");
		}

		return parsedResult.data.suggestions;
	} catch (error) {
		console.error("AI gap filling failed:", error);
		throw new Error("AI推测失败，请稍后重试");
	}
}
