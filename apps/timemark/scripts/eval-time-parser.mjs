#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import OpenAI from "openai";
import { evaluateSingleCase, estimateTotalRuntimeMs } from "./time-parse-eval-helpers.mjs";

const DEFAULT_BASE_URL = "https://ark.cn-beijing.volces.com/api/v3";
const DEFAULT_MODEL = "doubao-seed-2-0-mini-260215";
const DEFAULT_CASES_PATH = new URL("./time-parse-eval-cases.json", import.meta.url);
const DEFAULT_TOLERANCE_MINUTES = 15;
const DEFAULT_MAX_TOKENS = 1200;
const CATEGORIES = [
	"工作",
	"学习",
	"睡眠",
	"饮食",
	"运动",
	"娱乐",
	"社交",
	"通勤",
	"家务",
	"个人",
	"思考",
	"陪伴",
	"购物",
	"医疗",
	"其他",
];

function parseArgs(argv) {
	const result = {};
	for (let i = 0; i < argv.length; i += 1) {
		const key = argv[i];
		const value = argv[i + 1];
		if (key === "--") {
			continue;
		}
		if (!key.startsWith("--")) {
			continue;
		}
		if (!value || value.startsWith("--")) {
			result[key.slice(2)] = "true";
			continue;
		}
		result[key.slice(2)] = value.trim();
		i += 1;
	}
	return result;
}

function getEnv(name) {
	const value = process.env[name];
	return typeof value === "string" ? value.trim() : "";
}

function getFirstNonEmpty(values) {
	for (const value of values) {
		if (value) {
			return value;
		}
	}
	return "";
}

function getClientConfig(argConfig) {
	const cliApiKey = argConfig["api-key"];
	const cliBaseURL = argConfig["base-url"];
	const cliModel = argConfig.model;

	if (cliApiKey) {
		return {
			apiKey: cliApiKey,
			baseURL: getFirstNonEmpty([cliBaseURL, DEFAULT_BASE_URL]).replace(/\/+$/, ""),
			model: getFirstNonEmpty([cliModel, DEFAULT_MODEL]),
		};
	}

	const arkApiKey = getEnv("ARK_API_KEY");
	if (arkApiKey) {
		return {
			apiKey: arkApiKey,
			baseURL: getFirstNonEmpty([
				cliBaseURL,
				getEnv("ARK_BASE_URL"),
				DEFAULT_BASE_URL,
			]).replace(/\/+$/, ""),
			model: getFirstNonEmpty([cliModel, getEnv("ARK_MODEL"), DEFAULT_MODEL]),
		};
	}

	const aiApiKey = getEnv("AI_API_KEY");
	if (aiApiKey) {
		return {
			apiKey: aiApiKey,
			baseURL: getFirstNonEmpty([
				cliBaseURL,
				getEnv("AI_BASE_URL"),
				DEFAULT_BASE_URL,
			]).replace(/\/+$/, ""),
			model: getFirstNonEmpty([cliModel, getEnv("AI_MODEL"), DEFAULT_MODEL]),
		};
	}

	const openaiApiKey = getEnv("OPENAI_API_KEY");
	if (openaiApiKey) {
		return {
			apiKey: openaiApiKey,
			baseURL: getFirstNonEmpty([
				cliBaseURL,
				getEnv("OPENAI_BASE_URL"),
				DEFAULT_BASE_URL,
			]).replace(/\/+$/, ""),
			model: getFirstNonEmpty([cliModel, getEnv("OPENAI_MODEL"), DEFAULT_MODEL]),
		};
	}

	throw new Error(
		"Missing API key. Please set ARK_API_KEY / AI_API_KEY / OPENAI_API_KEY, or pass --api-key.",
	);
}

function toMs(startNs) {
	return Number(process.hrtime.bigint() - startNs) / 1_000_000;
}

function prettyMs(ms) {
	return `${ms.toFixed(0)}ms (${(ms / 1000).toFixed(2)}s)`;
}

function readContent(response) {
	return response.choices?.[0]?.message?.content?.trim() || "";
}

function parseJsonSafely(text) {
	try {
		return JSON.parse(text);
	} catch {
		const fencedMatch = text.match(/```json\s*([\s\S]*?)\s*```/i);
		if (fencedMatch?.[1]) {
			try {
				return JSON.parse(fencedMatch[1]);
			} catch {
				return null;
			}
		}

		const objectStart = text.indexOf("{");
		const objectEnd = text.lastIndexOf("}");
		if (objectStart === -1 || objectEnd === -1 || objectEnd <= objectStart) {
			return null;
		}

		try {
			return JSON.parse(text.slice(objectStart, objectEnd + 1));
		} catch {
			return null;
		}
	}
}

function getLocalContext(recordingStartTime, timezoneOffset) {
	const recordingTime = new Date(recordingStartTime);
	const safeOffset = Number.isFinite(timezoneOffset) ? timezoneOffset : -480;
	const localTime = new Date(recordingTime.getTime() - safeOffset * 60000);
	const dayMs = 24 * 60 * 60 * 1000;
	return {
		today: localTime.toISOString().slice(0, 10),
		yesterday: new Date(localTime.getTime() - dayMs).toISOString().slice(0, 10),
		tomorrow: new Date(localTime.getTime() + dayMs).toISOString().slice(0, 10),
		recordingTimeLabel: localTime.toISOString().slice(11, 16),
	};
}

function buildPrompt(testCase) {
	const context = getLocalContext(testCase.recordingStartTime, testCase.timezoneOffset);
	const gapMessage =
		testCase.gapStartTime && testCase.gapEndTime
			? `\n- 补录上下文：如果用户没有明确时间，优先在 ${testCase.gapStartTime} 到 ${testCase.gapEndTime} 内推断。`
			: "";

	return `
你是时间记录解析助手。请把语音内容转换为 JSON。

上下文：
- 昨天：${context.yesterday}，今天：${context.today}，明天：${context.tomorrow}
- 录音时间：${context.recordingTimeLabel}
- 如果用户说"昨天"，使用 ${context.yesterday}；说"今天"或未指定日期，使用 ${context.today}${gapMessage}
- 语音内容："${testCase.transcript}"

输出要求：
1. 只输出 JSON 对象，不要 markdown。
2. JSON 结构必须为：{ "timeBlocks": [...], "quickNotes": [...] }。
3. 每个 timeBlock 字段：
   - startTime: YYYY-MM-DDTHH:mm:ss（本地时间）
   - endTime: YYYY-MM-DDTHH:mm:ss（本地时间）
   - title: 可选，简短标题（最多10个汉字）
   - activity: 仅该时间段活动描述，不能复制整段语音
   - sourceText: 原文中对应这个时间段的片段
   - category: 必填，必须从 ${CATEGORIES.join("、")} 里选
   - tags: 可选，0-5 个关键词
4. 无法归入时间段的信息，放到 quickNotes 数组。
5. 如果语音中没有可确定时间段，返回 timeBlocks 空数组。
6. 可合理推断隐含时间段（例如“11:30才起床”可推断 00:00-11:30 为睡眠）。
`.trim();
}

function normalizePredictedBlocks(parsedObject) {
	if (!parsedObject || typeof parsedObject !== "object") {
		return [];
	}

	const blocks = Array.isArray(parsedObject.timeBlocks) ? parsedObject.timeBlocks : [];
	return blocks
		.filter((block) => typeof block === "object" && block !== null)
		.map((block) => ({
			startTime: typeof block.startTime === "string" ? block.startTime : "",
			endTime: typeof block.endTime === "string" ? block.endTime : "",
			title: typeof block.title === "string" ? block.title : undefined,
			activity: typeof block.activity === "string" ? block.activity : "",
			sourceText: typeof block.sourceText === "string" ? block.sourceText : undefined,
			category: typeof block.category === "string" ? block.category : undefined,
		}));
}

function parseNumberArg(value, fallback) {
	const parsed = Number.parseInt(value || "", 10);
	return Number.isFinite(parsed) ? parsed : fallback;
}

function formatPercent(value) {
	return `${(value * 100).toFixed(1)}%`;
}

async function loadCases(casesPath, limit) {
	const raw = await fs.readFile(casesPath, "utf8");
	const parsed = JSON.parse(raw);
	if (!Array.isArray(parsed)) {
		throw new Error("Case file must be a JSON array.");
	}

	const cases = limit > 0 ? parsed.slice(0, limit) : parsed;
	if (cases.length === 0) {
		throw new Error("No cases found in case file.");
	}

	return cases;
}

async function run() {
	const scriptStart = process.hrtime.bigint();
	const argConfig = parseArgs(process.argv.slice(2));
	const toleranceMinutes = parseNumberArg(
		argConfig["tolerance-minutes"],
		DEFAULT_TOLERANCE_MINUTES,
	);
	const maxTokens = parseNumberArg(argConfig["max-tokens"], DEFAULT_MAX_TOKENS);
	const limit = parseNumberArg(argConfig.limit, 0);
	const casesPath = argConfig.cases
		? path.resolve(process.cwd(), argConfig.cases)
		: DEFAULT_CASES_PATH;

	const cases = await loadCases(casesPath, limit);

	if (argConfig["dry-run"] === "true") {
		console.log("== Time Parser Batch Evaluation (Dry Run) ==");
		console.log(`Cases: ${cases.length}`);
		console.log(`Tolerance: ±${toleranceMinutes} minutes`);
		console.log("No API call made. Use --dry-run false or remove --dry-run to run evaluation.");
		return;
	}

	const config = getClientConfig(argConfig);
	const client = new OpenAI({
		apiKey: config.apiKey,
		baseURL: config.baseURL,
	});

	console.log("== Time Parser Batch Evaluation ==");
	console.log(`Model: ${config.model}`);
	console.log(`Base URL: ${config.baseURL}`);
	console.log(`Cases: ${cases.length}`);
	console.log(`Tolerance: ±${toleranceMinutes} minutes`);
	console.log("");

	const caseResults = [];
	let totalLatencyMs = 0;
	let totalPrecision = 0;
	let totalRecall = 0;
	let totalMatched = 0;
	let totalExpected = 0;
	let totalPredicted = 0;
	let totalTokens = 0;

	for (const [index, testCase] of cases.entries()) {
		const prompt = buildPrompt(testCase);
		const startedAt = process.hrtime.bigint();
		let rawText = "";
		let predictedBlocks = [];
		let parseError = null;
		let usageTokens = 0;

		try {
			const response = await client.chat.completions.create({
				model: config.model,
				messages: [{ role: "user", content: prompt }],
				temperature: 0,
				max_tokens: maxTokens,
			});
			rawText = readContent(response);
			usageTokens = response.usage?.total_tokens ?? 0;
			totalTokens += usageTokens;
			const parsedObject = parseJsonSafely(rawText);
			if (!parsedObject) {
				parseError = "JSON parse failed";
			} else {
				predictedBlocks = normalizePredictedBlocks(parsedObject);
			}
		} catch (error) {
			parseError = error instanceof Error ? error.message : "API call failed";
		}

		const latencyMs = toMs(startedAt);
		totalLatencyMs += latencyMs;

		const evalResult = evaluateSingleCase({
			expectedBlocks: Array.isArray(testCase.expectedBlocks) ? testCase.expectedBlocks : [],
			predictedBlocks,
			toleranceMinutes,
		});

		totalPrecision += evalResult.precision;
		totalRecall += evalResult.recall;
		totalMatched += evalResult.matchedExpectedCount;
		totalExpected += evalResult.expectedCount;
		totalPredicted += evalResult.predictedCount;

		const caseResult = {
			id: testCase.id || `case-${index + 1}`,
			latencyMs,
			usageTokens,
			parseError,
			...evalResult,
		};
		caseResults.push(caseResult);

		const status = caseResult.casePassed && !parseError ? "PASS" : "FAIL";
		console.log(
			`${String(index + 1).padStart(2, "0")}. [${status}] ${caseResult.id} | ${prettyMs(latencyMs)} | matched ${caseResult.matchedExpectedCount}/${caseResult.expectedCount} | predicted ${caseResult.predictedCount}`,
		);
		if (parseError) {
			console.log(`    parseError: ${parseError}`);
		}
	}

	const totalCases = caseResults.length;
	const passedCases = caseResults.filter((item) => item.casePassed && !item.parseError).length;
	const passRate = totalCases === 0 ? 0 : passedCases / totalCases;
	const avgLatencyMs = totalCases === 0 ? 0 : totalLatencyMs / totalCases;
	const avgPrecision = totalCases === 0 ? 0 : totalPrecision / totalCases;
	const avgRecall = totalCases === 0 ? 0 : totalRecall / totalCases;
	const macroF1 =
		avgPrecision + avgRecall === 0
			? 0
			: (2 * avgPrecision * avgRecall) / (avgPrecision + avgRecall);
	const microPrecision = totalPredicted === 0 ? 0 : totalMatched / totalPredicted;
	const microRecall = totalExpected === 0 ? 1 : totalMatched / totalExpected;
	const microF1 =
		microPrecision + microRecall === 0
			? 0
			: (2 * microPrecision * microRecall) / (microPrecision + microRecall);
	const estimated20CaseMs = estimateTotalRuntimeMs(20, avgLatencyMs);
	const totalRuntimeMs = toMs(scriptStart);

	console.log("");
	console.log("== Summary ==");
	console.log(`Pass rate: ${passedCases}/${totalCases} (${formatPercent(passRate)})`);
	console.log(
		`Macro precision/recall/F1: ${formatPercent(avgPrecision)} / ${formatPercent(avgRecall)} / ${formatPercent(macroF1)}`,
	);
	console.log(
		`Micro precision/recall/F1: ${formatPercent(microPrecision)} / ${formatPercent(microRecall)} / ${formatPercent(microF1)}`,
	);
	console.log(`Average latency: ${prettyMs(avgLatencyMs)}`);
	console.log(`Total runtime: ${prettyMs(totalRuntimeMs)}`);
	console.log(`Token usage (sum): ${totalTokens}`);
	console.log(
		`Estimated runtime for 20 cases at current latency: ${prettyMs(estimated20CaseMs)}`,
	);

	const failedCases = caseResults.filter((item) => !(item.casePassed && !item.parseError));
	if (failedCases.length > 0) {
		console.log("");
		console.log("Failed cases:");
		for (const failed of failedCases.slice(0, 8)) {
			console.log(
				`- ${failed.id}: matched ${failed.matchedExpectedCount}/${failed.expectedCount}, predicted ${failed.predictedCount}, recall ${formatPercent(failed.recall)}${failed.parseError ? `, error: ${failed.parseError}` : ""}`,
			);
		}
	}
}

run().catch((error) => {
	console.error("[ERROR] Batch evaluation failed");
	console.error(error);
	process.exit(1);
});
