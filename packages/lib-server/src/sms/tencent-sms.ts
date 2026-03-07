import { logger } from "@community/lib-server/logs";

interface TencentSMSConfig {
	secretId: string;
	secretKey: string;
	region: string;
	sdkAppId: string;
	signName: string;
	templateId: string;
}

interface SMSResponse {
	success: boolean;
	message?: string;
	requestId?: string;
}

function normalizePhoneNumber(phoneNumber: string): string {
	const trimmed = phoneNumber.trim().replace(/[()\s-]/g, "");
	if (!trimmed) {
		throw new Error("手机号不能为空");
	}

	// Convert international prefix 00 to +, e.g. 0086xxxxxxxxxxx -> +86xxxxxxxxxxx
	if (trimmed.startsWith("00")) {
		return normalizePhoneNumber(`+${trimmed.slice(2)}`);
	}

	if (trimmed.startsWith("+")) {
		const digits = trimmed.slice(1);
		if (!/^\d{2,15}$/.test(digits)) {
			throw new Error("手机号格式不正确");
		}
		return `+${digits}`;
	}

	// Default mainland China mobile numbers (11 digits starting with 1) to +86.
	if (/^1[3-9]\d{9}$/.test(trimmed)) {
		return `+86${trimmed}`;
	}

	// Allow 86-prefixed Chinese numbers without leading +.
	if (/^86\d{11}$/.test(trimmed)) {
		return `+${trimmed}`;
	}

	if (/^\d{2,15}$/.test(trimmed)) {
		return `+${trimmed}`;
	}

	throw new Error("手机号格式不正确");
}

export class TencentSMSService {
	private config: TencentSMSConfig;

	constructor(config: TencentSMSConfig) {
		this.config = config;
	}

	async sendVerificationCode(phoneNumber: string, code: string): Promise<SMSResponse> {
		try {
			const sdkModule = await import("tencentcloud-sdk-nodejs");
			const sdk: any = (sdkModule as any).default ?? sdkModule;
			const SmsClient = sdk.sms.v20210111.Client;
			const client = new SmsClient({
				credential: {
					secretId: this.config.secretId,
					secretKey: this.config.secretKey,
				},
				region: this.config.region,
				profile: {
					httpProfile: {
						endpoint: "sms.tencentcloudapi.com",
					},
				},
			});

			const formattedPhone = normalizePhoneNumber(phoneNumber);
			const response = await client.SendSms({
				PhoneNumberSet: [formattedPhone],
				SmsSdkAppId: this.config.sdkAppId,
				SignName: this.config.signName,
				TemplateId: this.config.templateId,
				TemplateParamSet: [code],
			});

			const sendStatus = response.SendStatusSet?.[0];
			if (!sendStatus || sendStatus.Code !== "Ok") {
				const message =
					sendStatus?.Message || sendStatus?.Code || "短信网关返回失败（未拿到发送状态）";
				logger.error(`Failed to deliver SMS to ${phoneNumber}`, {
					requestId: response.RequestId,
					phoneNumber: formattedPhone,
					sendStatus,
				});
				return {
					success: false,
					requestId: response.RequestId,
					message,
				};
			}

			logger.info(`SMS sent successfully to ${phoneNumber}`, {
				requestId: response.RequestId,
				phoneNumber: formattedPhone,
				sendStatusCode: sendStatus.Code,
			});

			return {
				success: true,
				requestId: response.RequestId,
				message: "验证码发送成功",
			};
		} catch (error) {
			logger.error(`Failed to send SMS to ${phoneNumber}:`, error);
			return {
				success: false,
				message: error instanceof Error ? error.message : "发送短信失败",
			};
		}
	}

	static isValidPhoneNumber(phoneNumber: string): boolean {
		return /^\+?[1-9]\d{1,14}$/.test(phoneNumber.replace(/\s/g, ""));
	}
}

export function createTencentSMSService(): TencentSMSService {
	const config: TencentSMSConfig = {
		secretId: process.env.TENCENT_CLOUD_SECRET_ID!,
		secretKey: process.env.TENCENT_CLOUD_SECRET_KEY!,
		region: process.env.TENCENT_SMS_REGION || "ap-guangzhou",
		sdkAppId: process.env.TENCENT_SMS_SDK_APP_ID!,
		signName: process.env.TENCENT_SMS_SIGN_NAME!,
		templateId: process.env.TENCENT_SMS_TEMPLATE_ID!,
	};

	const requiredEnvVars = [
		"TENCENT_CLOUD_SECRET_ID",
		"TENCENT_CLOUD_SECRET_KEY",
		"TENCENT_SMS_SDK_APP_ID",
		"TENCENT_SMS_SIGN_NAME",
		"TENCENT_SMS_TEMPLATE_ID",
	];

	for (const envVar of requiredEnvVars) {
		if (!process.env[envVar]) {
			throw new Error(`Missing required environment variable: ${envVar}`);
		}
	}

	return new TencentSMSService(config);
}

export async function sendVerificationCodeSMS(
	phoneNumber: string,
	code: string,
): Promise<SMSResponse> {
	const smsService = createTencentSMSService();
	return smsService.sendVerificationCode(phoneNumber, code);
}
