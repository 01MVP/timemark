import assert from "node:assert/strict";
import test from "node:test";

import { extractVoiceTranscriptQuickNotes, getVoiceTranscriptStatus } from "../voice-transcript.ts";

test("extractVoiceTranscriptQuickNotes prioritizes parsed quick notes", () => {
	const notes = extractVoiceTranscriptQuickNotes({
		transcript: "原始语音",
		parsedCount: 0,
		parsedJson: {
			status: "success",
			quickNotes: ["记得报销", "  复盘会议  ", ""],
		},
	});

	assert.deepEqual(notes, ["记得报销", "复盘会议"]);
});

test("extractVoiceTranscriptQuickNotes skips fallback while processing", () => {
	const notes = extractVoiceTranscriptQuickNotes({
		transcript: "处理中语音",
		parsedCount: 0,
		parsedJson: {
			status: "processing",
		},
	});

	assert.deepEqual(notes, []);
});

test("extractVoiceTranscriptQuickNotes falls back to transcript when no parsed notes", () => {
	const notes = extractVoiceTranscriptQuickNotes({
		transcript: "今天主要在写文章",
		parsedCount: 0,
		parsedJson: null,
	});

	assert.deepEqual(notes, ["今天主要在写文章"]);
});

test("getVoiceTranscriptStatus resolves known status", () => {
	assert.equal(getVoiceTranscriptStatus({ status: "processing" }), "processing");
	assert.equal(getVoiceTranscriptStatus({ status: "success" }), "success");
	assert.equal(getVoiceTranscriptStatus({ status: "failed" }), "failed");
	assert.equal(getVoiceTranscriptStatus({ status: "unknown" }), "unknown");
	assert.equal(getVoiceTranscriptStatus(null), "unknown");
});
