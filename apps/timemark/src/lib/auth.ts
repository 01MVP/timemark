import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { phoneNumber } from "better-auth/plugins";
import { db } from "./db";

export const auth = betterAuth({
	baseURL:
		process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001",
	database: prismaAdapter(db, {
		provider: "postgresql",
	}),
	emailAndPassword: {
		enabled: false, // 禁用邮箱登录
	},
	plugins: [
		phoneNumber({
			sendOTP: async ({ phoneNumber, code }) => {
				// 检查是否强制使用真实短信（通过环境变量）
				const forceSMS = process.env.FORCE_SMS_IN_DEV === "true";

				// 开发环境：默认打印验证码，除非设置了 FORCE_SMS_IN_DEV=true
				if (process.env.NODE_ENV === "development" && !forceSMS) {
					console.log(`[DEV] 验证码: ${code} (手机号: ${phoneNumber})`);
					return;
				}

				// 生产环境或开发环境强制短信：使用腾讯云短信服务
				const { sendVerificationCodeSMS } = await import(
					"@community/lib-server/sms/tencent-sms"
				);
				const result = await sendVerificationCodeSMS(phoneNumber, code);
				if (!result.success) {
					throw new Error(result.message || "发送验证码失败");
				}
			},
			signUpOnVerification: {
				getTempEmail: (phoneNumber) => {
					// 使用手机号确保唯一性，加上时间戳防止冲突
					const timestamp = Date.now();
					const cleanPhone = phoneNumber.replace("+", "");
					return `${cleanPhone}_${timestamp}@sms.timetracker.local`;
				},
				getTempName: (phoneNumber) => `用户${phoneNumber.slice(-4)}`,
			},
			otpLength: 6,
			expiresIn: 300, // 5 分钟
			allowedAttempts: 3,
			requireVerification: false, // 允许未验证手机号登录，以支持重复登录场景
		}),
	],
	session: {
		expiresIn: 60 * 60 * 24 * 7, // 7 天
		cookieCache: {
			enabled: true,
			maxAge: 5 * 60, // 5 分钟
		},
	},
});
