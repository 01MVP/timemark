"use client";

import { TimemarkLogoMark } from "@/components/brand/timemark-logo";
import { authClient, useSession } from "@/lib/auth-client";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function resolveAuthError(err: unknown, fallback: string): string {
	if (err instanceof Error && /failed to fetch/i.test(err.message)) {
		return "请求失败：请确认当前访问地址与服务一致（不要混用 localhost 和局域网 IP）。";
	}

	if (err instanceof Error && err.message.trim()) {
		return err.message;
	}

	return fallback;
}

function normalizePhoneInput(input: string): string {
	const normalized = input.trim().replace(/[()\s-]/g, "");
	if (!normalized) {
		return "";
	}

	if (normalized.startsWith("00")) {
		return normalizePhoneInput(`+${normalized.slice(2)}`);
	}

	if (normalized.startsWith("+")) {
		return `+${normalized.slice(1).replace(/\D/g, "")}`;
	}

	if (/^1[3-9]\d{9}$/.test(normalized)) {
		return `+86${normalized}`;
	}

	if (/^86\d{11}$/.test(normalized)) {
		return `+${normalized}`;
	}

	return normalized;
}

function isE164PhoneNumber(phone: string): boolean {
	return /^\+[1-9]\d{1,14}$/.test(phone);
}

export default function LoginPage() {
	const router = useRouter();
	const { data: session, isPending } = useSession();
	const [phoneNumber, setPhoneNumber] = useState("");
	const [verificationCode, setVerificationCode] = useState("");
	const [step, setStep] = useState<"phone" | "verify">("phone");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const [countdown, setCountdown] = useState(0);
	const [intent, setIntent] = useState<string | null>(null);

	useEffect(() => {
		if (!isPending && session) {
			router.replace("/thread");
		}
	}, [session, isPending, router]);
	useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		setIntent(params.get("intent"));
	}, []);
	const intentMessage =
		intent === "demo-saved"
			? "你刚刚的解析结果，登录后可直接保存到时间线。"
			: intent === "gap-filler"
				? "登录后可体验 AI 自动补全遗漏时间。"
				: null;

	const handleSendCode = async () => {
		const normalizedPhone = normalizePhoneInput(phoneNumber);
		if (!normalizedPhone) {
			setError("请输入手机号");
			return;
		}
		if (!isE164PhoneNumber(normalizedPhone)) {
			setError("手机号格式不正确，请输入 +86 或直接输入 11 位中国大陆手机号");
			return;
		}

		try {
			setLoading(true);
			setError("");

			await authClient.phoneNumber.sendOtp({
				phoneNumber: normalizedPhone,
			});

			setPhoneNumber(normalizedPhone);
			setStep("verify");
			setCountdown(60);

			// Start countdown
			const timer = setInterval(() => {
				setCountdown((prev) => {
					if (prev <= 1) {
						clearInterval(timer);
						return 0;
					}
					return prev - 1;
				});
			}, 1000);
		} catch (err) {
			setError(resolveAuthError(err, "发送验证码失败"));
		} finally {
			setLoading(false);
		}
	};

	const handleVerify = async () => {
		const normalizedCode = verificationCode.trim();
		if (!normalizedCode) {
			setError("请输入验证码");
			return;
		}

		try {
			setLoading(true);
			setError("");

			const result = await authClient.phoneNumber.verify({
				phoneNumber,
				code: normalizedCode,
			});

			if (result.error) {
				setError(result.error.message || "验证失败");
				return;
			}

			router.push("/thread");
			router.refresh();
		} catch (err) {
			setError(resolveAuthError(err, "验证失败"));
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="relative min-h-screen overflow-hidden bg-[var(--thread-bg)] px-4 py-10">
			<div className="pointer-events-none absolute -left-20 top-10 h-48 w-48 rounded-full bg-[var(--thread-accent)]/8 blur-3xl" />
			<div className="pointer-events-none absolute -right-16 bottom-8 h-40 w-40 rounded-full bg-black/6 blur-3xl" />

			<div className="mx-auto flex w-full max-w-4xl items-center justify-center">
				<div className="w-full max-w-md rounded-[16px] border border-black/5 bg-white/90 p-6 shadow-[0_24px_64px_rgba(0,0,0,0.08)] backdrop-blur">
					<div className="mb-6 flex items-center justify-between">
						<Link
							href="/"
							className="mono inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)] hover:text-[var(--thread-ink)]"
						>
							<ArrowLeft className="h-3.5 w-3.5" />
							返回首页
						</Link>
						<div className="mono rounded-full bg-[var(--thread-bg)] px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
							Phone Auth
						</div>
					</div>

					<div className="mb-6 text-center">
						<div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-[18px] border border-black/10 bg-[var(--thread-bg)] shadow-[0_6px_20px_rgba(0,0,0,0.06)]">
							<TimemarkLogoMark className="h-11 w-11" decorative={false} />
						</div>
						<h1 className="text-2xl font-bold text-[var(--thread-ink)]">
							登录 TimeMark
						</h1>
						<p className="mt-2 text-sm text-[var(--thread-muted)]">
							{step === "phone"
								? "输入手机号获取验证码"
								: "输入收到的 6 位验证码完成登录"}
						</p>
					</div>

					{intentMessage && (
						<div className="mb-4 rounded-[10px] border border-[var(--thread-accent)]/25 bg-[var(--thread-accent)]/8 px-3 py-2 text-sm text-[var(--thread-ink)]">
							{intentMessage}
						</div>
					)}

					{error && (
						<div className="mb-4 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
							{error}
						</div>
					)}

					{step === "phone" ? (
						<div className="space-y-4">
							<div className="space-y-2">
								<Label htmlFor="phone">手机号</Label>
								<Input
									id="phone"
									type="tel"
									placeholder="请输入手机号"
									value={phoneNumber}
									onChange={(e) => setPhoneNumber(e.target.value)}
									disabled={loading}
									className="border-[var(--thread-line)] bg-white focus-visible:ring-[var(--thread-focus)]"
								/>
								<p className="text-xs text-[var(--thread-muted)]">
									支持中国大陆手机号，格式：+86 或直接输入11位数字
								</p>
							</div>

							<Button
								onClick={handleSendCode}
								disabled={loading || !phoneNumber}
								className="w-full bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
							>
								{loading ? (
									<>
										<Loader2 className="w-4 h-4 mr-2 animate-spin" />
										发送中...
									</>
								) : (
									"获取验证码"
								)}
							</Button>
						</div>
					) : (
						<div className="space-y-3">
							<div className="space-y-2">
								<Label htmlFor="code">验证码</Label>
								<Input
									id="code"
									type="text"
									placeholder="请输入6位验证码"
									value={verificationCode}
									onChange={(e) => setVerificationCode(e.target.value)}
									disabled={loading}
									maxLength={6}
									className="border-[var(--thread-line)] bg-white tracking-[0.3em] focus-visible:ring-[var(--thread-focus)]"
								/>
								<p className="text-xs text-[var(--thread-muted)]">
									验证码已发送至 {phoneNumber}
								</p>
							</div>

							<Button
								onClick={handleVerify}
								disabled={loading || !verificationCode}
								className="w-full bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
							>
								{loading ? (
									<>
										<Loader2 className="w-4 h-4 mr-2 animate-spin" />
										验证中...
									</>
								) : (
									"登录"
								)}
							</Button>

							<Button
								variant="outline"
								onClick={handleSendCode}
								disabled={loading || countdown > 0}
								className="w-full border-[var(--thread-line)] bg-white hover:bg-[var(--thread-bg)]"
							>
								{countdown > 0 ? `重新发送 (${countdown}s)` : "重新发送验证码"}
							</Button>

							<Button
								variant="ghost"
								onClick={() => {
									setStep("phone");
									setVerificationCode("");
									setError("");
								}}
								className="w-full text-[var(--thread-muted)] hover:text-[var(--thread-ink)]"
							>
								返回修改手机号
							</Button>
						</div>
					)}

					<div className="mt-6 rounded-[10px] bg-[var(--thread-bg)] px-3 py-2">
						<p className="mono text-[10px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
							<Sparkles className="mr-1 inline h-3 w-3" />
							登录后可开始语音记录、时间轴回看与 AI 洞察
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}
