"use client";

import { Button } from "@community/ui/ui/button";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const TIME_RANGE_PATTERN =
	/(凌晨|早上|上午|中午|下午|傍晚|晚上|夜里)?\s*(\d{1,2})(?:[:：点时](\d{1,2}))?(半)?\s*(?:到|至|-|—|~|～)\s*(凌晨|早上|上午|中午|下午|傍晚|晚上|夜里)?\s*(\d{1,2})(?:[:：点时](\d{1,2}))?(半)?/g;
const SEGMENT_BREAK_CHARS = ["，", "。", "；", ";", "!", "！", "?", "？", "\n"] as const;
const DEFAULT_DEMO_TEXT = "下午2点到4点在写代码，4点半到5点开会";

interface CategoryRule {
	category: string;
	title: string;
	tags: string[];
	keywords: string[];
}

const CATEGORY_RULES: CategoryRule[] = [
	{
		category: "工作",
		title: "专注工作",
		tags: ["工作", "产出"],
		keywords: ["代码", "开发", "开会", "会议", "文档", "需求", "debug", "产品", "工作", "复盘"],
	},
	{
		category: "学习",
		title: "学习提升",
		tags: ["学习", "成长"],
		keywords: ["学习", "课程", "读书", "看书", "刷题", "复习", "听课", "练习"],
	},
	{
		category: "饮食",
		title: "吃饭补给",
		tags: ["饮食", "补给"],
		keywords: ["吃饭", "午饭", "晚饭", "早餐", "用餐", "做饭", "喝咖啡", "点餐"],
	},
	{
		category: "运动",
		title: "运动恢复",
		tags: ["运动", "健康"],
		keywords: ["运动", "跑步", "健身", "训练", "瑜伽", "散步", "拉伸", "骑行"],
	},
];

export interface DemoTimeBlock {
	id: string;
	title: string;
	activity: string;
	category: string;
	tags: string[];
	startLabel: string;
	endLabel: string;
	durationMinutes: number;
}

function parseHourTo24(period: string | undefined, rawHour: number): number {
	let hour = rawHour;

	if (period === "凌晨") {
		if (hour === 12) {
			hour = 0;
		}
		return hour;
	}

	if (period === "早上" || period === "上午") {
		if (hour === 12) {
			hour = 0;
		}
		return hour;
	}

	if (period === "中午") {
		if (hour < 11) {
			hour += 12;
		}
		return hour;
	}

	if (period === "下午" || period === "傍晚" || period === "晚上" || period === "夜里") {
		if (hour < 12) {
			hour += 12;
		}
		return hour;
	}

	return hour;
}

function parseTimeToMinutes(
	period: string | undefined,
	hourToken: string,
	minuteToken: string | undefined,
	halfToken: string | undefined,
): number | null {
	const hour = Number.parseInt(hourToken, 10);
	if (Number.isNaN(hour) || hour < 0 || hour > 23) {
		return null;
	}

	let minute = 0;
	if (halfToken) {
		minute = 30;
	} else if (minuteToken) {
		minute = Number.parseInt(minuteToken, 10);
	}

	if (Number.isNaN(minute) || minute < 0 || minute > 59) {
		return null;
	}

	const hour24 = parseHourTo24(period, hour);
	return hour24 * 60 + minute;
}

function toClockLabel(minutes: number): string {
	const normalized = ((minutes % 1440) + 1440) % 1440;
	const hour = Math.floor(normalized / 60)
		.toString()
		.padStart(2, "0");
	const minute = (normalized % 60).toString().padStart(2, "0");
	return `${hour}:${minute}`;
}

function toDurationLabel(durationMinutes: number): string {
	if (durationMinutes < 60) {
		return `${durationMinutes}m`;
	}

	const hours = Math.floor(durationMinutes / 60);
	const minutes = durationMinutes % 60;
	if (!minutes) {
		return `${hours}h`;
	}

	return `${hours}h ${minutes}m`;
}

function truncateText(value: string, length: number): string {
	return Array.from(value).slice(0, length).join("");
}

function getSegmentBoundary(text: string, fromIndex: number): number {
	let boundary = text.length;
	for (const char of SEGMENT_BREAK_CHARS) {
		const index = text.indexOf(char, fromIndex);
		if (index >= 0 && index < boundary) {
			boundary = index;
		}
	}
	return boundary;
}

function classifyActivity(activity: string) {
	const normalizedActivity = activity.toLowerCase();
	for (const rule of CATEGORY_RULES) {
		if (rule.keywords.some((keyword) => normalizedActivity.includes(keyword.toLowerCase()))) {
			return rule;
		}
	}

	return {
		category: "其他",
		title: "日常安排",
		tags: ["日常", "演示"],
		keywords: [],
	};
}

function extractActivity(text: string, matchedText: string, matchEnd: number): string {
	const segmentEnd = getSegmentBoundary(text, matchEnd);
	const segment = text.slice(matchEnd, segmentEnd).trim();
	const cleaned = segment
		.replace(matchedText, "")
		.replace(/^(在|我|去|做|进行|安排|还在|然后|并且|接着|继续|再)+/g, "")
		.replace(/[，。；;!！?？]/g, " ")
		.replace(/\s+/g, " ")
		.trim();

	if (!cleaned) {
		return "安排事项";
	}

	return cleaned;
}

function parseDemoTimeBlocks(input: string): DemoTimeBlock[] {
	const parsed: DemoTimeBlock[] = [];
	const trimmedInput = input.trim();
	if (!trimmedInput) {
		return parsed;
	}

	for (const match of trimmedInput.matchAll(TIME_RANGE_PATTERN)) {
		if (parsed.length >= 3) {
			break;
		}

		const [matchedText] = match;
		if (!matchedText) {
			continue;
		}

		const [
			,
			startPeriod,
			startHour,
			startMinute,
			startHalf,
			endPeriod,
			endHour,
			endMinute,
			endHalf,
		] = match;

		if (!startHour || !endHour) {
			continue;
		}

		const startTotalMinutes = parseTimeToMinutes(
			startPeriod,
			startHour,
			startMinute,
			startHalf,
		);
		let endTotalMinutes = parseTimeToMinutes(endPeriod, endHour, endMinute, endHalf);

		if (startTotalMinutes === null || endTotalMinutes === null) {
			continue;
		}

		if (!endPeriod && endTotalMinutes <= startTotalMinutes) {
			endTotalMinutes += 12 * 60;
		}
		if (endTotalMinutes <= startTotalMinutes) {
			endTotalMinutes += 24 * 60;
		}

		const durationMinutes = endTotalMinutes - startTotalMinutes;
		if (durationMinutes <= 0 || durationMinutes > 12 * 60) {
			continue;
		}

		const matchEnd = (match.index ?? 0) + matchedText.length;
		const activity = extractActivity(trimmedInput, matchedText, matchEnd);
		const categoryRule = classifyActivity(activity);
		const titleCandidate = truncateText(activity, 10);

		parsed.push({
			id: `${parsed.length}-${startTotalMinutes}-${endTotalMinutes}`,
			title: titleCandidate || categoryRule.title,
			activity,
			category: categoryRule.category,
			tags: Array.from(new Set([...categoryRule.tags, "演示结果"]))
				.filter(Boolean)
				.slice(0, 3),
			startLabel: toClockLabel(startTotalMinutes),
			endLabel: toClockLabel(endTotalMinutes),
			durationMinutes,
		});
	}

	return parsed;
}

export function AhaDemo() {
	const [input, setInput] = useState(DEFAULT_DEMO_TEXT);
	const [parsedBlocks, setParsedBlocks] = useState<DemoTimeBlock[]>(() =>
		parseDemoTimeBlocks(DEFAULT_DEMO_TEXT),
	);
	const [isParsing, setIsParsing] = useState(false);
	const [parseError, setParseError] = useState("");

	const handleParse = () => {
		const text = input.trim();
		if (!text) {
			setParseError("请输入一句包含时间范围的描述");
			setParsedBlocks([]);
			return;
		}

		setIsParsing(true);
		setParseError("");

		window.setTimeout(() => {
			const nextBlocks = parseDemoTimeBlocks(text);
			if (nextBlocks.length === 0) {
				setParseError("暂未识别到时间范围，试试“下午2点到4点在写代码”");
				setParsedBlocks([]);
				setIsParsing(false);
				return;
			}

			setParsedBlocks(nextBlocks);
			setIsParsing(false);
		}, 300);
	};

	return (
		<div className="mt-8 rounded-2xl border border-black/10 bg-white p-5 shadow-[0_16px_40px_rgba(0,0,0,0.06)]">
			<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
				Aha Demo
			</p>
			<h2 className="mt-2 text-xl font-bold text-[var(--thread-ink)] lg:text-2xl">
				先试 10 秒 Demo
			</h2>
			<p className="mt-1 text-sm text-[var(--thread-muted)]">
				不用注册，先看看一句话会被整理成什么样的时间块。
			</p>

			<textarea
				value={input}
				onChange={(event) => setInput(event.target.value)}
				placeholder="试试输入：下午2点到4点在写代码"
				rows={3}
				className="mt-4 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm text-[var(--thread-ink)] outline-none focus:border-black/25"
			/>

			<div className="mt-3 flex flex-wrap items-center gap-3">
				<Button
					type="button"
					onClick={handleParse}
					disabled={isParsing}
					className="bg-[var(--thread-ink)] text-white hover:bg-[var(--thread-accent)]"
				>
					{isParsing ? (
						<>
							<Loader2 className="mr-2 h-4 w-4 animate-spin" />
							解析中...
						</>
					) : (
						"先试 10 秒 Demo"
					)}
				</Button>
				<p className="text-xs text-[var(--thread-muted)]">
					{parseError || "支持自然语言时间表达，最多展示 3 条演示结果"}
				</p>
			</div>

			{parsedBlocks.length > 0 && (
				<div className="mt-5 space-y-3">
					<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
						演示结果
					</p>
					{parsedBlocks.map((block) => (
						<div
							key={block.id}
							className="rounded-xl border border-black/5 bg-[var(--thread-bg)] p-3"
						>
							<p className="mono text-[11px] text-[var(--thread-muted)]">
								{block.startLabel} - {block.endLabel}
							</p>
							<p className="mt-1 font-semibold text-[var(--thread-ink)]">
								{block.title}
							</p>
							<p className="mt-1 text-sm text-black/65">{block.activity}</p>
							<div className="mt-3 flex flex-wrap gap-2">
								<span className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60">
									{block.category}
								</span>
								<span className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60">
									{toDurationLabel(block.durationMinutes)}
								</span>
								{block.tags.map((tag) => (
									<span
										key={`${block.id}-${tag}`}
										className="mono rounded bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-black/60"
									>
										{tag}
									</span>
								))}
							</div>
						</div>
					))}
				</div>
			)}

			{parsedBlocks.length > 0 && (
				<div className="mt-5 rounded-xl border border-[var(--thread-accent)]/20 bg-[var(--thread-accent)]/5 p-3">
					<p className="text-sm text-[var(--thread-ink)]">
						<Sparkles className="mr-1 inline h-4 w-4 text-[var(--thread-accent)]" />
						解析成功，登录后可保存你的时间线。
					</p>
					<Button
						asChild
						size="sm"
						className="mt-3 bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
					>
						<Link href="/auth/login?intent=demo-saved">
							登录保存结果
							<ArrowRight className="h-4 w-4" />
						</Link>
					</Button>
				</div>
			)}
		</div>
	);
}
