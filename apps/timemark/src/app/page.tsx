"use client";

import { GapFillerShowcase } from "@/components/landing/gap-filler-showcase";
import { VoicePreview } from "@/components/landing/voice-preview";
import { TimemarkLogo } from "@/components/brand/timemark-logo";
import { useSession } from "@/lib/auth-client";
import { Button } from "@community/ui/ui/button";
import { ArrowRight, Clock3, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const STEP_ITEMS = [
	{
		title: "随手说几句话",
		description: "例如：「下午两点到四点写代码，然后开了个会」",
	},
	{
		title: "AI 自动整理",
		description: "自动解析时间段、分类、标签，生成时间块",
	},
	{
		title: "时间线沉淀",
		description: "每天的生活都有迹可循，随时翻看回顾",
	},
];

const DIFFERENTIATOR_ITEMS = [
	{
		title: "空白段补全",
		description: "根据上下文和历史习惯，帮你补齐忘记记录的时间。",
	},
	{
		title: "像聊天一样记录",
		description: "不用打字，随口说几句，AI 帮你整理好。",
	},
	{
		title: "AI 自动分类",
		description: "按活动自动归档，复盘更轻松。",
	},
	{
		title: "翻看过去",
		description: "原来我这一年都在干这些事——时间变成可回味的轨迹。",
	},
];

const SCENARIO_ITEMS = [
	{
		title: "自由职业者",
		description: "追踪项目时间，快速看见投入与产出。",
	},
	{
		title: "学生",
		description: "学习、休息、娱乐一目了然，安排更平衡。",
	},
	{
		title: "想记录生活的人",
		description: "不靠记忆回想昨天，知道这一年时间都花在哪里。",
	},
];

export default function LandingPage() {
	const router = useRouter();
	const { data: session, isPending } = useSession();

	useEffect(() => {
		if (!isPending && session) {
			router.replace("/thread");
		}
	}, [session, isPending, router]);

	return (
		<div className="relative min-h-screen overflow-hidden bg-[var(--thread-bg)] px-6 py-10">
			<div className="pointer-events-none absolute -left-16 top-8 h-52 w-52 rounded-full bg-[var(--thread-accent)]/10 blur-3xl" />
			<div className="pointer-events-none absolute -right-20 bottom-2 h-52 w-52 rounded-full bg-black/6 blur-3xl" />

			<div className="mx-auto w-full max-w-6xl">
				<section className="flex min-h-[70vh] flex-col justify-center">
					<TimemarkLogo className="mb-2" markClassName="h-9 w-9" />
					<h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-[var(--thread-ink)] lg:text-6xl">
						你的时间都去哪了？
					</h1>
					<p className="mt-4 max-w-2xl text-base leading-relaxed text-black/65">
						随手说几句话，AI 帮你记录今天的每一刻。不只是工作效率，是你整个生活的轨迹。
					</p>
					<div className="mt-6 flex flex-wrap gap-3">
						<Button
							asChild
							size="lg"
							className="bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
						>
							<Link href="/auth/login">
								免费开始记录
								<ArrowRight className="h-4 w-4" />
							</Link>
						</Button>
					</div>
					<VoicePreview />
					<p className="mono mt-6 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
						<Clock3 className="h-3.5 w-3.5" />
						就算忘了记录，AI 也能根据历史习惯帮你补上
					</p>
				</section>

				<section className="grid gap-8 pb-14 lg:grid-cols-[1.1fr_0.9fr]">
					<GapFillerShowcase />

					<div className="space-y-4">
						<div className="rounded-xl border border-black/5 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
								更多能力
							</p>
							<p className="mt-2 text-sm text-[var(--thread-muted)]">
								除了空白段补全，时刻还提供一整套轻量记录 +
								洞察能力，帮你长期留住生活的痕迹。
							</p>
						</div>
						{DIFFERENTIATOR_ITEMS.map((item) => (
							<div
								key={item.title}
								className="rounded-xl border border-black/5 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
							>
								<p className="text-base font-bold text-[var(--thread-ink)]">
									{item.title}
								</p>
								<p className="mt-1 text-sm text-[var(--thread-muted)]">
									{item.description}
								</p>
							</div>
						))}
					</div>
				</section>

				<section className="pb-14">
					<h2 className="text-2xl font-bold tracking-tight text-[var(--thread-ink)]">
						三步完成记录
					</h2>
					<div className="mt-5 grid gap-4 sm:grid-cols-3">
						{STEP_ITEMS.map((item, index) => (
							<div
								key={item.title}
								className="rounded-xl border border-black/5 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
							>
								<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
									步骤 {index + 1}
								</p>
								<p className="mt-2 font-semibold text-[var(--thread-ink)]">
									{item.title}
								</p>
								<p className="mt-1 text-sm text-[var(--thread-muted)]">
									{item.description}
								</p>
							</div>
						))}
					</div>
				</section>

				<section className="pb-14">
					<h2 className="text-2xl font-bold tracking-tight text-[var(--thread-ink)]">
						谁在使用时刻
					</h2>
					<div className="mt-5 grid gap-4 sm:grid-cols-3">
						{SCENARIO_ITEMS.map((item) => (
							<div
								key={item.title}
								className="rounded-xl border border-black/5 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
							>
								<p className="font-semibold text-[var(--thread-ink)]">
									{item.title}
								</p>
								<p className="mt-1 text-sm text-[var(--thread-muted)]">
									{item.description}
								</p>
							</div>
						))}
					</div>
				</section>

				<section className="pb-6 text-center">
					<div className="rounded-2xl border border-black/5 bg-white px-6 py-10 shadow-[0_12px_32px_rgba(0,0,0,0.04)]">
						<Sparkles className="mx-auto h-5 w-5 text-[var(--thread-accent)]" />
						<h2 className="mt-3 text-2xl font-bold tracking-tight text-[var(--thread-ink)]">
							从第一条记录开始
						</h2>
						<p className="mx-auto mt-2 max-w-xl text-sm text-[var(--thread-muted)]">
							今天就开始，用一句话留下你的第一个时间块。以后翻看，原来你的生活这么丰富。
						</p>
						<Button
							asChild
							size="lg"
							className="mt-5 bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
						>
							<Link href="/auth/login">
								免费开始记录
								<ArrowRight className="h-4 w-4" />
							</Link>
						</Button>
					</div>
				</section>
			</div>
		</div>
	);
}
