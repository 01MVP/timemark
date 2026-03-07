"use client";

import { useMirrorProfile } from "@/hooks/use-mirror-profile";
import { useSession } from "@/lib/auth-client";
import { Button } from "@community/ui/ui/button";
import { Loader2, Save, Sparkles, Target } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

function normalizeMultilineInput(value: string, limit: number): string[] {
	const list = value
		.split("\n")
		.map((item) => item.trim())
		.filter((item) => item.length > 0)
		.slice(0, limit);
	return Array.from(new Set(list));
}

export default function ThreadSettingsPage() {
	const { data: session } = useSession();
	const userId = session?.user?.id;

	const { presets, profile, isLoading, isSaving, updateProfile, error } =
		useMirrorProfile(userId);

	const [selectedPreset, setSelectedPreset] = useState<string>("");
	const [principlesText, setPrinciplesText] = useState("");
	const [goalsText, setGoalsText] = useState("");

	useEffect(() => {
		if (!profile) {
			return;
		}

		setSelectedPreset(profile.selectedPreset);
		setPrinciplesText(profile.principles.join("\n"));
		setGoalsText(profile.goals.join("\n"));
	}, [profile]);

	const activePreset = useMemo(
		() => presets.find((item) => item.id === selectedPreset) ?? null,
		[presets, selectedPreset],
	);

	if (!userId || isLoading) {
		return (
			<div className="flex min-h-[45vh] items-center justify-center">
				<Loader2 className="h-8 w-8 animate-spin text-[var(--thread-muted)]" />
			</div>
		);
	}

	const handleApplyPreset = (presetId: string) => {
		const preset = presets.find((item) => item.id === presetId);
		if (!preset) {
			return;
		}

		setSelectedPreset(presetId);
		setPrinciplesText(preset.principles.join("\n"));
		setGoalsText(preset.goals.join("\n"));
	};

	const handleSave = async () => {
		try {
			const principles = normalizeMultilineInput(principlesText, 16);
			const goals = normalizeMultilineInput(goalsText, 16);

			if (principles.length === 0) {
				toast.error("请至少保留一条原则");
				return;
			}

			if (goals.length === 0) {
				toast.error("请至少保留一个目标");
				return;
			}

			await updateProfile({
				selectedPreset,
				principles,
				goals,
			});

			toast.success("心镜原则已保存");
		} catch (saveError) {
			console.error("Failed to save mirror profile:", saveError);
			toast.error("保存失败，请稍后重试");
		}
	};

	return (
		<div className="mx-auto w-full max-w-4xl space-y-6">
			<section className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
				<p className="mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]">
					心镜设定
				</p>
				<h1 className="mt-3 text-2xl font-bold text-[var(--thread-ink)]">
					定义你的原则与目标
				</h1>
				<p className="mt-2 text-sm leading-relaxed text-[var(--thread-muted)]">
					每天夜里 AI
					会根据这些原则分析你当天的语音记录，判断你是否在按自己认同的方式生活。
				</p>
				{error && <p className="mt-3 text-sm text-red-600">加载失败：{error}</p>}
			</section>

			<section className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
				<div className="mb-4 flex items-center gap-2">
					<Sparkles className="h-4 w-4 text-[var(--thread-accent)]" />
					<h2 className="text-lg font-bold text-[var(--thread-ink)]">内置模板</h2>
				</div>
				<div className="grid gap-3 md:grid-cols-3">
					{presets.map((preset) => {
						const isActive = preset.id === selectedPreset;
						return (
							<button
								type="button"
								key={preset.id}
								onClick={() => handleApplyPreset(preset.id)}
								className={`rounded-[12px] border p-4 text-left transition-all ${
									isActive
										? "border-[var(--thread-accent)] bg-[var(--thread-accent)]/5"
										: "border-black/10 hover:border-black/20"
								}`}
							>
								<p className="font-semibold text-[var(--thread-ink)]">
									{preset.name}
								</p>
								<p className="mt-1 text-sm text-[var(--thread-muted)]">
									{preset.description}
								</p>
							</button>
						);
					})}
				</div>
			</section>

			<section className="grid gap-4 lg:grid-cols-2">
				<div className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
					<div className="mb-3 flex items-center gap-2">
						<Target className="h-4 w-4 text-[var(--thread-accent)]" />
						<h3 className="font-bold text-[var(--thread-ink)]">我的原则</h3>
					</div>
					<p className="mb-3 text-xs text-[var(--thread-muted)]">
						每行一条，建议 5-8 条。
					</p>
					<textarea
						value={principlesText}
						onChange={(event) => setPrinciplesText(event.target.value)}
						className="h-56 w-full resize-none rounded-[10px] border border-black/10 bg-[var(--thread-bg)] px-3 py-3 text-sm leading-6 text-[var(--thread-ink)] outline-none transition focus:border-[var(--thread-accent)]"
						placeholder="例如：先做重要而不紧急的事"
					/>
				</div>

				<div className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
					<div className="mb-3 flex items-center gap-2">
						<Target className="h-4 w-4 text-[var(--thread-accent)]" />
						<h3 className="font-bold text-[var(--thread-ink)]">我的目标</h3>
					</div>
					<p className="mb-3 text-xs text-[var(--thread-muted)]">
						每行一个目标，建议 3-5 条。
					</p>
					<textarea
						value={goalsText}
						onChange={(event) => setGoalsText(event.target.value)}
						className="h-56 w-full resize-none rounded-[10px] border border-black/10 bg-[var(--thread-bg)] px-3 py-3 text-sm leading-6 text-[var(--thread-ink)] outline-none transition focus:border-[var(--thread-accent)]"
						placeholder="例如：每天完成一个高价值行动"
					/>
				</div>
			</section>

			<section className="rounded-[16px] border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<p className="text-sm text-[var(--thread-muted)]">
							当前模板：
							<span className="ml-1 font-semibold text-[var(--thread-ink)]">
								{activePreset?.name ?? "未选择"}
							</span>
						</p>
					</div>
					<Button
						onClick={handleSave}
						disabled={isSaving}
						className="bg-[var(--thread-accent)] text-white hover:bg-[var(--thread-accent)]/95"
					>
						{isSaving ? (
							<>
								<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								保存中...
							</>
						) : (
							<>
								<Save className="mr-2 h-4 w-4" />
								保存原则与目标
							</>
						)}
					</Button>
				</div>
			</section>
		</div>
	);
}
