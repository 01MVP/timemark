// Aliyun NLS token endpoint for Recorder.js ASR
// Returns token in format expected by Recorder.ASR_Aliyun_Short

const REFRESH_AHEAD_MS = 2 * 60 * 60 * 1000; // 2 hours

interface TokenCache {
	appkey: string;
	token: string;
	expireTime: number;
}

// Use globalThis for cache persistence across hot reloads
const g = globalThis as typeof globalThis & {
	__aliyun_nls_token__?: TokenCache;
};

function isCacheValid(cache: TokenCache): boolean {
	return cache.expireTime * 1000 - Date.now() > REFRESH_AHEAD_MS;
}

async function fetchToken(): Promise<TokenCache> {
	const accessKeyId = process.env.ALIYUN_ACCESS_KEY_ID?.trim();
	const accessKeySecret = process.env.ALIYUN_ACCESS_KEY_SECRET?.trim();
	const appkey = process.env.ALIYUN_APP_KEY?.trim();

	if (!accessKeyId || !accessKeySecret || !appkey) {
		throw new Error("请配置 ALIYUN_ACCESS_KEY_ID / ALIYUN_ACCESS_KEY_SECRET / ALIYUN_APP_KEY");
	}

	// eslint-disable-next-line @typescript-eslint/no-require-imports
	const PopCore = require("@alicloud/pop-core");
	const client = new PopCore({
		accessKeyId,
		accessKeySecret,
		endpoint: "https://nls-meta.cn-shanghai.aliyuncs.com",
		apiVersion: "2019-02-28",
	});

	const data = await client.request("CreateToken", {}, { method: "POST" });
	const token = data?.Token?.Id;
	const expireTime = Number(data?.Token?.ExpireTime || 0);

	if (!token) throw new Error("CreateToken 返回为空");

	return { appkey, token, expireTime };
}

async function handleToken() {
	try {
		if (g.__aliyun_nls_token__ && isCacheValid(g.__aliyun_nls_token__)) {
			const { appkey, token, expireTime } = g.__aliyun_nls_token__;
			return Response.json({
				c: 0,
				m: "",
				v: { appkey, token, expireTime },
			});
		}

		const result = await fetchToken();
		g.__aliyun_nls_token__ = result;

		const { appkey, token, expireTime } = result;
		return Response.json({ c: 0, m: "", v: { appkey, token, expireTime } });
	} catch (error) {
		const message = error instanceof Error ? error.message : "获取 Token 失败";
		return Response.json({ c: 1, m: message, v: null }, { status: 502 });
	}
}

export const GET = handleToken;
export const POST = handleToken;
