import OpenAI from "openai";

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_ASR_MODEL = "whisper-1";

export interface AsrConfig {
	apiKey: string;
	baseURL: string;
	model: string;
}

function getFirstNonEmpty(values: Array<string | undefined>): string {
	for (const value of values) {
		const normalized = value?.trim();
		if (normalized) {
			return normalized;
		}
	}

	return "";
}

export function resolveAsrConfig(env: NodeJS.ProcessEnv = process.env): AsrConfig {
	const apiKey = getFirstNonEmpty([env.AI_API_KEY, env.OPENAI_API_KEY, env.ARK_API_KEY]);
	if (!apiKey) {
		throw new Error(
			"Missing ASR API key. Please set AI_API_KEY / OPENAI_API_KEY / ARK_API_KEY.",
		);
	}

	const baseURL = getFirstNonEmpty([
		env.AI_BASE_URL,
		env.OPENAI_BASE_URL,
		env.ARK_BASE_URL,
		DEFAULT_OPENAI_BASE_URL,
	]).replace(/\/+$/, "");

	const model = getFirstNonEmpty([
		env.AI_ASR_MODEL,
		env.OPENAI_ASR_MODEL,
		env.ARK_ASR_MODEL,
		env.AI_MODEL,
		env.OPENAI_MODEL,
		env.ARK_MODEL,
		DEFAULT_ASR_MODEL,
	]);

	return {
		apiKey,
		baseURL,
		model,
	};
}

export async function transcribeAudioFile(
	audioFile: File,
	env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
	const config = resolveAsrConfig(env);
	const client = new OpenAI({
		apiKey: config.apiKey,
		baseURL: config.baseURL,
	});

	const transcription = await client.audio.transcriptions.create({
		file: audioFile,
		model: config.model,
	});

	return typeof transcription.text === "string" ? transcription.text.trim() : "";
}
