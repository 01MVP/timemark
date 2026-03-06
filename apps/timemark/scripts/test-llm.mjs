#!/usr/bin/env node

import OpenAI from "openai";

const DEFAULT_BASE_URL = "https://ark.cn-beijing.volces.com/api/v3";
const DEFAULT_MODEL = "doubao-seed-2-0-mini-260215";
const DEFAULT_CASE_2_MAX_TOKENS = 700;

function parseArgs(argv) {
	const result = {};
	for (let i = 0; i < argv.length; i += 1) {
		const key = argv[i];
		const value = argv[i + 1];
		if (!key.startsWith("--") || !value || value.startsWith("--")) {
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
			} catch {}
		}

		const objectStart = text.indexOf("{");
		const objectEnd = text.lastIndexOf("}");
		if (objectStart === -1 || objectEnd === -1 || objectEnd <= objectStart) {
			return null;
		}
		const candidate = text.slice(objectStart, objectEnd + 1);
		try {
			return JSON.parse(candidate);
		} catch {
			return null;
		}
	}
}

function getTotalMinutes(timeBlocks) {
	return timeBlocks.reduce((sum, block) => {
		const start = new Date(block.startTime);
		const end = new Date(block.endTime);
		if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
			return sum;
		}
		const minutes = (end.getTime() - start.getTime()) / 60000;
		return minutes > 0 ? sum + minutes : sum;
	}, 0);
}

async function run() {
	const scriptStart = process.hrtime.bigint();
	const argConfig = parseArgs(process.argv.slice(2));
	const config = getClientConfig(argConfig);
	const client = new OpenAI({
		apiKey: config.apiKey,
		baseURL: config.baseURL,
	});

	console.log("== LLM Smoke Test ==");
	console.log(`Base URL: ${config.baseURL}`);
	console.log(`Model: ${config.model}`);
	console.log("");

	const jokeStart = process.hrtime.bigint();
	const jokeResponse = await client.chat.completions.create({
		model: config.model,
		messages: [
			{
				role: "system",
				content: "你是一个风格简洁的中文助手。",
			},
			{
				role: "user",
				content: "写一个一句话冷笑话，20字以内。",
			},
		],
		temperature: 0.7,
		max_tokens: 80,
	});
	const jokeMs = toMs(jokeStart);
	const jokeText = readContent(jokeResponse);
	console.log("[Case 1] 一句话笑话");
	console.log(`Latency: ${prettyMs(jokeMs)}`);
	console.log(`Output: ${jokeText || "(empty)"}`);
	console.log("");

	const sampleText =
		argConfig.text ||
		process.env.TIME_BLOCK_TEXT ||
		[
			"我今天早上8点到8点40在写周报，8点40到9点开站会，",
			"9点到10点20处理线上bug，10点20到11点看了PR并回复评论。",
			"下午2点到3点15做了新功能设计，3点20到4点写代码，",
			"4点到4点30和产品对齐需求，晚上7点到8点运动。",
			"另外记一下：明天要补报销。",
		].join("");
	const localNow = new Date();
	const localDate = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Shanghai",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	})
		.format(localNow)
		.replace(/\//g, "-");

	const parsePrompt = `
你是时间记录解析助手。请把文本转换为 JSON。

上下文日期（北京时间）：
- 今天是 ${localDate}。

输出要求：
1. 仅输出 JSON 对象，不要 markdown。
2. JSON 结构固定为：
{
  "timeBlocks": [
    {
      "startTime": "YYYY-MM-DDTHH:mm:ss",
      "endTime": "YYYY-MM-DDTHH:mm:ss",
      "activity": "活动描述"
    }
  ],
  "quickNotes": ["无法归入时间段的信息（可为空）"]
}
3. 如果没有可解析时间段，timeBlocks 返回空数组。
4. quickNotes 为数组，可为空。
5. 用户没有说日期时，默认使用今天（${localDate}）作为日期。

文本：
${sampleText}
`.trim();

	const parseStart = process.hrtime.bigint();
	const parseResponse = await client.chat.completions.create({
		model: config.model,
		messages: [
			{
				role: "user",
				content: parsePrompt,
			},
		],
		temperature: 0,
		max_tokens:
			Number.parseInt(argConfig["case2-max-tokens"] || "", 10) || DEFAULT_CASE_2_MAX_TOKENS,
	});
	const parseMs = toMs(parseStart);
	const parseRawText = readContent(parseResponse);
	const parsed = parseJsonSafely(parseRawText);
	if (!parsed) {
		console.log("Raw output (parse failed):");
		console.log(parseRawText.slice(0, 500) || "(empty)");
	}
	const timeBlocks = Array.isArray(parsed?.timeBlocks) ? parsed.timeBlocks : [];
	const quickNotes = Array.isArray(parsed?.quickNotes) ? parsed.quickNotes : [];
	const totalMinutes = getTotalMinutes(timeBlocks);

	console.log("[Case 2] 文本 -> 时间块");
	console.log(`Latency: ${prettyMs(parseMs)}`);
	console.log(`Input chars: ${sampleText.length}`);
	console.log(`Time blocks: ${timeBlocks.length}`);
	console.log(`Quick notes: ${quickNotes.length}`);
	console.log(`Total parsed duration: ${totalMinutes.toFixed(1)} minutes`);
	if (timeBlocks.length > 0) {
		console.log("Blocks:");
		for (const [index, block] of timeBlocks.entries()) {
			console.log(
				`  ${index + 1}. ${block.startTime} -> ${block.endTime} | ${block.activity || "(no activity)"}`,
			);
		}
	}
	if (quickNotes.length > 0) {
		console.log("Quick notes:");
		for (const note of quickNotes) {
			console.log(`  - ${note}`);
		}
	}
	console.log("");

	const totalMs = toMs(scriptStart);
	console.log("== Summary ==");
	console.log(`Case 1 latency: ${prettyMs(jokeMs)}`);
	console.log(`Case 2 latency: ${prettyMs(parseMs)}`);
	console.log(`Total runtime: ${prettyMs(totalMs)}`);
}

run().catch((error) => {
	console.error("[ERROR] LLM test failed");
	console.error(error);
	process.exit(1);
});
