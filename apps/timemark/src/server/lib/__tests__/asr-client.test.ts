import assert from "node:assert/strict";
import test from "node:test";

import { resolveAsrConfig } from "../asr-client.ts";

test("resolveAsrConfig prefers OPENAI_ASR_MODEL when provided", () => {
	const config = resolveAsrConfig({
		OPENAI_API_KEY: "key-openai",
		OPENAI_BASE_URL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
		OPENAI_ASR_MODEL: "qwen-audio-asr",
		OPENAI_MODEL: "qwen-plus",
	});

	assert.equal(config.apiKey, "key-openai");
	assert.equal(config.baseURL, "https://dashscope.aliyuncs.com/compatible-mode/v1");
	assert.equal(config.model, "qwen-audio-asr");
});

test("resolveAsrConfig falls back to OPENAI_MODEL when ASR model is absent", () => {
	const config = resolveAsrConfig({
		OPENAI_API_KEY: "key-openai",
		OPENAI_BASE_URL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
		OPENAI_MODEL: "qwen3.5-plus",
	});

	assert.equal(config.model, "qwen3.5-plus");
});

test("resolveAsrConfig prefers AI_* credentials over OPENAI_*", () => {
	const config = resolveAsrConfig({
		AI_API_KEY: "key-ai",
		AI_BASE_URL: "https://api.openai.com/v1",
		AI_ASR_MODEL: "gpt-4o-mini-transcribe",
		OPENAI_API_KEY: "key-openai",
		OPENAI_BASE_URL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
		OPENAI_ASR_MODEL: "qwen-audio-asr",
	});

	assert.equal(config.apiKey, "key-ai");
	assert.equal(config.baseURL, "https://api.openai.com/v1");
	assert.equal(config.model, "gpt-4o-mini-transcribe");
});

test("resolveAsrConfig throws when API key is missing", () => {
	assert.throws(() => resolveAsrConfig({ OPENAI_ASR_MODEL: "qwen-audio-asr" }), /API key/);
});
