"use client";

import { TimemarkLogo } from "@/components/brand/timemark-logo";
import { VoicePreview } from "@/components/landing/voice-preview";
import { useSession } from "@/lib/auth-client";
import { Button } from "@community/ui/ui/button";
import {
	ArrowRight,
	BookHeart,
	MessageCircleHeart,
	Mic2,
	MoonStar,
	ShieldCheck,
	Sparkles,
	Target,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const FLOW_ITEMS = [
	{
		title: "白天随手说",
		description: "录下你今天做了什么、想了什么、卡在了哪里。",
		icon: Mic2,
	},
	{
		title: "夜晚自动生成心镜",
		description: "AI 给出你的心路总结、原则对齐度与时间分布。",
		icon: MoonStar,
	},
	{
		title: "继续深聊",
		description: "基于报告追问自己，逐步靠近真实与一致。",
		icon: MessageCircleHeart,
	},
];

const VALUE_ITEMS = [
	{
		title: "像心理咨询一样复盘",
		description: "不是只看效率，而是看到情绪、动机和反复出现的模式。",
		icon: BookHeart,
	},
	{
		title: "原则与目标可追踪",
		description: "支持内置模板（如理想人生、纳瓦尔简版）和自定义规则。",
		icon: Target,
	},
	{
		title: "私密与长期沉淀",
		description: "每天一点记录，长期看到自己真正的人生轨迹。",
		icon: ShieldCheck,
	},
];

export default function LandingPage() {
	const router = useRouter();
	const { data: session, isPending } = useSession();

	useEffect(() => {
		if (!isPending && session) {
			router.replace("/thread");
		}
	}, [isPending, router, session]);

	return (
		<div className="relative min-h-screen overflow-hidden bg-[var(--thread-bg)] px-6 py-10">
			<div className="pointer-events-none absolute -left-16 top-8 h-52 w-52 rounded-full bg-[var(--thread-accent)]/10 blur-3xl" />
			<div className="pointer-events-none absolute -right-20 bottom-2 h-52 w-52 rounded-full bg-black/6 blur-3xl" />

			<div className="mx-auto w-full max-w-6xl">
				<section className="flex min-h-[70vh] flex-col justify-center">
					<TimemarkLogo className="mb-2" markClassName="h-9 w-9" />
					<h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-[var(--thread-ink)] lg:text-6xl">
						每天 5 分钟，照见更真实的自己
					</h1>
					<p className="mt-4 max-w-2xl text-base leading-relaxed text-black/65">
						心镜是一款语音心理复盘 App。白天随口记录，夜晚自动收到 AI
						镜像报告：你把时间花在了哪里、你是否在按自己的原则生活、下一步该怎么走。
					</p>
					<div className="mt-6 flex flex-wrap gap-3">
						<Button
							asChild
							size="lg"
							className="bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
						>
							<Link href="/auth/login">
								开始我的心镜
								<ArrowRight className="h-4 w-4" />
							</Link>
						</Button>
					</div>
					<VoicePreview />
					<p className="mono mt-6 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
						<Sparkles className="h-3.5 w-3.5" />
						你可以选内置原则，也可以写自己的目标与规则
					</p>
				</section>

				<section className="pb-12">
					<h2 className="text-2xl font-bold tracking-tight text-[var(--thread-ink)]">
						使用流程
					</h2>
					<div className="mt-5 grid gap-4 sm:grid-cols-3">
						{FLOW_ITEMS.map((item, index) => {
							const Icon = item.icon;
							return (
								<div
									key={item.title}
									className="rounded-xl border border-black/5 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
								>
									<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
										步骤 {index + 1}
									</p>
									<div className="mt-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--thread-bg)] text-[var(--thread-accent)]">
										<Icon className="h-5 w-5" />
									</div>
									<p className="mt-3 font-semibold text-[var(--thread-ink)]">
										{item.title}
									</p>
									<p className="mt-1 text-sm text-[var(--thread-muted)]">
										{item.description}
									</p>
								</div>
							);
						})}
					</div>
				</section>

				<section className="pb-14">
					<h2 className="text-2xl font-bold tracking-tight text-[var(--thread-ink)]">
						为什么是心镜
					</h2>
					<div className="mt-5 grid gap-4 sm:grid-cols-3">
						{VALUE_ITEMS.map((item) => {
							const Icon = item.icon;
							return (
								<div
									key={item.title}
									className="rounded-xl border border-black/5 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
								>
									<Icon className="h-5 w-5 text-[var(--thread-accent)]" />
									<p className="mt-3 font-semibold text-[var(--thread-ink)]">
										{item.title}
									</p>
									<p className="mt-1 text-sm text-[var(--thread-muted)]">
										{item.description}
									</p>
								</div>
							);
						})}
					</div>
				</section>

				<section className="pb-6 text-center">
					<div className="rounded-2xl border border-black/5 bg-white px-6 py-10 shadow-[0_12px_32px_rgba(0,0,0,0.04)]">
						<Sparkles className="mx-auto h-5 w-5 text-[var(--thread-accent)]" />
						<h2 className="mt-3 text-2xl font-bold tracking-tight text-[var(--thread-ink)]">
							从今晚开始，看见真正的你
						</h2>
						<p className="mx-auto mt-2 max-w-xl text-sm text-[var(--thread-muted)]">
							先录第一条语音，晚上就能收到你的第一份 AI 心镜报告。
						</p>
						<Button
							asChild
							size="lg"
							className="mt-5 bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
						>
							<Link href="/auth/login">
								开始我的心镜
								<ArrowRight className="h-4 w-4" />
							</Link>
						</Button>
					</div>
				</section>
			</div>
		</div>
	);
}
