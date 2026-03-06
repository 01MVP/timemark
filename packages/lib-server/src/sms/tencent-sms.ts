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
	const trimmed = phoneNumber.trim().replace(/[\s-]/g, "");
	if (!trimmed) {
		throw new Error("手机号不能为空");
	}
	if (trimmed.startsWith("+")) {
		return trimmed;
	}
	return `+${trimmed}`;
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

			logger.info(`SMS sent successfully to ${phoneNumber}`, {
				requestId: response.RequestId,
				phoneNumber: formattedPhone,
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
