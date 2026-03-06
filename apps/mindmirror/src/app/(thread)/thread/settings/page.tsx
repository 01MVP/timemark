"use client";

import { useDefaultTimes } from "@/hooks/use-default-times";
import { useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { Button } from "@community/ui/ui/button";
import { format, subDays } from "date-fns";
import { Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const CATEGORIES = [
	"工作",
	"学习",
	"睡眠",
	"饮食",
	"运动",
	"娱乐",
	"社交",
	"通勤",
	"家务",
	"个人",
	"思考",
	"陪伴",
	"购物",
	"医疗",
	"其他",
];

const DAYS_OF_WEEK = [
	{ value: 0, label: "日" },
	{ value: 1, label: "一" },
	{ value: 2, label: "二" },
	{ value: 3, label: "三" },
	{ value: 4, label: "四" },
	{ value: 5, label: "五" },
	{ value: 6, label: "六" },
];

interface DefaultTimeForm {
	startTime: string;
	endTime: string;
	activity: string;
	category: string;
	daysOfWeek: number[];
	isEnabled: boolean;
}

interface ThreadSwitchProps {
	checked: boolean;
	onChange: (checked: boolean) => void;
	disabled?: boolean;
}

function ThreadSwitch({ checked, onChange, disabled }: ThreadSwitchProps) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			disabled={disabled}
			onClick={() => onChange(!checked)}
			className={cn(
				"relative h-6 w-11 rounded-[99px] bg-black/15 transition-colors",
				checked && "bg-[var(--thread-ink)]",
				disabled && "cursor-not-allowed opacity-60",
			)}
		>
			<span
				className={cn(
					"absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.12)] transition-transform [transition-timing-function:cubic-bezier(0.175,0.885,0.32,1.275)]",
					checked && "translate-x-5",
				)}
			/>
		</button>
	);
}

export default function ThreadSettingsPage() {
	const { data: session } = useSession();
	const userId = session?.user?.id;
	const displayName = session?.user?.name || session?.user?.phoneNumber || "TimeMark User";
	const avatarLabel = displayName.slice(0, 1).toUpperCase();

	const {
		defaultTimes,
		isLoading,
		error,
		isCreating,
		isUpdating,
		isDeleting,
		createDefaultTime,
		updateDefaultTime,
		deleteDefaultTime,
	} = useDefaultTimes(userId);

	const [showForm, setShowForm] = useState(false);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [exportStartDate, setExportStartDate] = useState(() =>
		format(subDays(new Date(), 6), "yyyy-MM-dd"),
	);
	const [exportEndDate, setExportEndDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
	const [isExporting, setIsExporting] = useState<"csv" | "json" | null>(null);
	const [formData, setFormData] = useState<DefaultTimeForm>({
		startTime: "07:00",
		endTime: "08:00",
		activity: "",
		category: "睡眠",
		daysOfWeek: [],
		isEnabled: true,
	});

	const sortedDefaultTimes = useMemo(
		() => [...defaultTimes].sort((a, b) => a.startTime.localeCompare(b.startTime)),
		[defaultTimes],
	);

	const resetForm = () => {
		setFormData({
			startTime: "07:00",
			endTime: "08:00",
			activity: "",
			category: "睡眠",
			daysOfWeek: [],
			isEnabled: true,
		});
		setShowForm(false);
		setEditingId(null);
	};

	const toggleDay = (day: number) => {
		setFormData((prev) => ({
			...prev,
			daysOfWeek: prev.daysOfWeek.includes(day)
				? prev.daysOfWeek.filter((value) => value !== day)
				: [...prev.daysOfWeek, day].sort(),
		}));
	};

	const handleEdit = (item: (typeof defaultTimes)[number]) => {
		setFormData({
			startTime: item.startTime,
			endTime: item.endTime,
			activity: item.activity,
			category: item.category,
			daysOfWeek: item.daysOfWeek,
			isEnabled: item.isEnabled,
		});
		setEditingId(item.id);
		setShowForm(true);
	};

	const handleDelete = async (id: string) => {
		const confirmed = window.confirm("确认删除这条默认时间模板？删除后不可恢复。");
		if (!confirmed) {
			return;
		}

		try {
			await deleteDefaultTime(id);
			toast.success("默认时间已删除");
		} catch (deleteError) {
			console.error("Failed to delete default time:", deleteError);
			toast.error("删除失败，请稍后重试");
		}
	};

	const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();

		if (!formData.activity.trim()) {
			toast.error("请输入活动名称");
			return;
		}

		try {
			if (editingId) {
				await updateDefaultTime(editingId, formData);
				toast.success("默认时间已更新");
			} else {
				await createDefaultTime(formData);
				toast.success("默认时间已创建");
			}
			resetForm();
		} catch (submitError) {
			console.error("Failed to save default time:", submitError);
			toast.error("保存失败，请重试");
		}
	};

	const triggerDownload = (blob: Blob, filename: string) => {
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		link.remove();
		URL.revokeObjectURL(url);
	};

	const handleExport = async (formatType: "csv" | "json") => {
		if (exportStartDate > exportEndDate) {
			toast.error("开始日期不能晚于结束日期");
			return;
		}

		try {
			setIsExporting(formatType);
			const response = await fetch("/api/export", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					startDate: exportStartDate,
					endDate: exportEndDate,
					format: formatType,
				}),
			});

			if (!response.ok) {
				throw new Error("Failed to export data");
			}

			if (formatType === "csv") {
				const blob = await response.blob();
				triggerDownload(blob, `timemark-${exportStartDate}-${exportEndDate}.csv`);
			} else {
				const data = await response.json();
				const blob = new Blob([JSON.stringify(data.data || [], null, 2)], {
					type: "application/json;charset=utf-8",
				});
				triggerDownload(blob, `timemark-${exportStartDate}-${exportEndDate}.json`);
			}

			toast.success("导出成功");
		} catch (exportError) {
			console.error("Failed to export data:", exportError);
			toast.error("导出失败，请稍后重试");
		} finally {
			setIsExporting(null);
		}
	};

	if (isLoading || !userId) {
		return (
			<div className="flex min-h-[45vh] items-center justify-center">
				<Loader2 className="h-8 w-8 animate-spin text-[var(--thread-muted)]" />
			</div>
		);
	}

	if (error) {
		return (
			<div className="rounded-[12px] border border-black/5 bg-white p-8 text-center shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
				<p className="text-red-600">加载设置失败：{error}</p>
			</div>
		);
	}

	return (
		<div className="mx-auto w-full max-w-[840px]">
			<header className="mb-10 hidden lg:block">
				<h1 className="text-3xl font-bold tracking-tight text-[var(--thread-ink)]">
					偏好设置
				</h1>
			</header>

			<section className="mb-10">
				<p className="mb-4 border-b border-black/15 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--thread-muted)]">
					账户
				</p>
				<div className="flex items-center gap-5 rounded-[12px] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
					<div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--thread-ink)] text-2xl font-bold italic text-white">
						{avatarLabel}
					</div>
					<div>
						<p className="text-lg font-bold text-[var(--thread-ink)]">{displayName}</p>
						<p className="mt-1 text-sm text-[var(--thread-muted)]">
							{session?.user?.phoneNumber || "未绑定手机号"}
						</p>
					</div>
				</div>
			</section>

			<section className="mb-10">
				<p className="mb-2 border-b border-black/15 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--thread-muted)]">
					通用
				</p>
				<div className="divide-y divide-black/10 rounded-[12px] bg-white px-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
					<div className="flex items-center justify-between py-5">
						<div>
							<p className="text-base font-bold text-[var(--thread-ink)]">界面风格</p>
							<p className="text-xs text-[var(--thread-muted)]">The Thread</p>
						</div>
						<p className="text-sm font-bold text-[var(--thread-muted)]">轨迹模式</p>
					</div>
					<div className="flex items-center justify-between py-5">
						<p className="text-base font-bold text-[var(--thread-ink)]">显示语言</p>
						<p className="text-sm font-bold text-[var(--thread-muted)]">简体中文</p>
					</div>
					<div className="flex items-center justify-between py-5">
						<div>
							<p className="text-base font-bold text-[var(--thread-ink)]">主题模式</p>
							<p className="text-xs text-[var(--thread-muted)]">
								当前为 Thread 轨迹主题
							</p>
						</div>
						<p className="text-sm font-bold text-[var(--thread-muted)]">固定</p>
					</div>
				</div>
			</section>

			<section className="mb-10">
				<p className="mb-2 border-b border-black/15 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--thread-muted)]">
					TimeMark AI
				</p>
				<div className="divide-y divide-black/10 rounded-[12px] bg-white px-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
					<div className="flex items-center justify-between py-5">
						<div>
							<p className="text-base font-bold text-[var(--thread-ink)]">
								AI 语调风格
							</p>
							<p className="text-xs text-[var(--thread-muted)]">用于日报与建议文本</p>
						</div>
						<p className="text-sm font-bold text-[var(--thread-muted)]">
							理智 / 分析型
						</p>
					</div>
					<div className="flex items-center justify-between py-5">
						<div>
							<p className="text-base font-bold text-[var(--thread-ink)]">
								语音解析状态
							</p>
							<p className="text-xs text-[var(--thread-muted)]">
								录音完成后自动进行 AI 解析
							</p>
						</div>
						<p className="text-sm font-bold text-[var(--thread-muted)]">已启用</p>
					</div>
				</div>
			</section>

			<section className="mb-10">
				<p className="mb-2 border-b border-black/15 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--thread-muted)]">
					数据与隐私
				</p>
				<div className="rounded-[12px] bg-white px-5 py-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
					<div>
						<p className="text-base font-bold text-[var(--thread-ink)]">数据导出</p>
						<p className="mt-1 text-xs text-[var(--thread-muted)]">
							按日期范围导出时间记录（CSV / JSON）
						</p>
						<div className="mt-4 grid gap-3 sm:grid-cols-2">
							<label className="text-xs text-[var(--thread-muted)]">
								开始日期
								<input
									type="date"
									value={exportStartDate}
									onChange={(event) => setExportStartDate(event.target.value)}
									className="mt-1 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-[var(--thread-ink)] outline-none focus:border-black/30"
								/>
							</label>
							<label className="text-xs text-[var(--thread-muted)]">
								结束日期
								<input
									type="date"
									value={exportEndDate}
									onChange={(event) => setExportEndDate(event.target.value)}
									className="mt-1 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-[var(--thread-ink)] outline-none focus:border-black/30"
								/>
							</label>
						</div>
						<div className="mt-4 flex flex-wrap gap-2">
							<Button
								type="button"
								variant="outline"
								onClick={() => handleExport("csv")}
								disabled={isExporting !== null}
							>
								{isExporting === "csv" ? "导出中..." : "导出 CSV"}
							</Button>
							<Button
								type="button"
								variant="outline"
								onClick={() => handleExport("json")}
								disabled={isExporting !== null}
							>
								{isExporting === "json" ? "导出中..." : "导出 JSON"}
							</Button>
						</div>
					</div>
				</div>
			</section>

			<section>
				<div className="mb-4 flex items-center justify-between border-b border-black/15 pb-2">
					<p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--thread-muted)]">
						默认时间模板
					</p>
					{!showForm && (
						<Button
							type="button"
							onClick={() => setShowForm(true)}
							className="h-8 rounded-full bg-[var(--thread-ink)] px-3 text-xs hover:bg-[var(--thread-accent)]"
						>
							<Plus className="mr-1 h-3.5 w-3.5" /> 添加
						</Button>
					)}
				</div>

				{showForm && (
					<form
						onSubmit={handleSubmit}
						className="mb-5 rounded-[12px] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
					>
						<div className="mb-4 flex items-center justify-between">
							<h2 className="text-base font-bold text-[var(--thread-ink)]">
								{editingId ? "编辑默认时间" : "新增默认时间"}
							</h2>
							<button
								type="button"
								onClick={resetForm}
								className="rounded-full p-1 text-[var(--thread-muted)] hover:bg-[var(--thread-bg)] hover:text-[var(--thread-ink)]"
							>
								<X className="h-4 w-4" />
							</button>
						</div>

						<div className="grid gap-3 sm:grid-cols-2">
							<input
								type="time"
								value={formData.startTime}
								onChange={(event) =>
									setFormData((prev) => ({
										...prev,
										startTime: event.target.value,
									}))
								}
								className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black/30"
								required
							/>
							<input
								type="time"
								value={formData.endTime}
								onChange={(event) =>
									setFormData((prev) => ({
										...prev,
										endTime: event.target.value,
									}))
								}
								className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black/30"
								required
							/>
						</div>

						<input
							type="text"
							value={formData.activity}
							onChange={(event) =>
								setFormData((prev) => ({
									...prev,
									activity: event.target.value,
								}))
							}
							placeholder="活动名称，例如：晨间阅读"
							className="mt-3 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black/30"
							required
						/>

						<select
							value={formData.category}
							onChange={(event) =>
								setFormData((prev) => ({
									...prev,
									category: event.target.value,
								}))
							}
							className="mt-3 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black/30"
						>
							{CATEGORIES.map((category) => (
								<option key={category} value={category}>
									{category}
								</option>
							))}
						</select>

						<div className="mt-3 flex flex-wrap gap-2">
							{DAYS_OF_WEEK.map((day) => (
								<button
									key={day.value}
									type="button"
									onClick={() => toggleDay(day.value)}
									className={cn(
										"h-8 min-w-8 rounded-full border px-3 text-xs font-bold",
										formData.daysOfWeek.includes(day.value)
											? "border-[var(--thread-ink)] bg-[var(--thread-ink)] text-white"
											: "border-black/20 text-[var(--thread-muted)] hover:text-[var(--thread-ink)]",
									)}
								>
									周{day.label}
								</button>
							))}
						</div>

						<div className="mt-4 flex items-center justify-between">
							<p className="text-sm text-[var(--thread-muted)]">启用此模板</p>
							<ThreadSwitch
								checked={formData.isEnabled}
								onChange={(checked) =>
									setFormData((prev) => ({
										...prev,
										isEnabled: checked,
									}))
								}
							/>
						</div>

						<div className="mt-5 flex gap-2">
							<Button
								type="submit"
								disabled={isCreating || isUpdating}
								className="bg-[var(--thread-ink)] hover:bg-[var(--thread-accent)]"
							>
								{isCreating || isUpdating ? (
									<Loader2 className="mr-1 h-4 w-4 animate-spin" />
								) : (
									<Save className="mr-1 h-4 w-4" />
								)}
								保存模板
							</Button>
							<Button type="button" variant="outline" onClick={resetForm}>
								取消
							</Button>
						</div>
					</form>
				)}

				<div className="space-y-3">
					{sortedDefaultTimes.length === 0 ? (
						<div className="rounded-[12px] bg-white p-6 text-center text-sm text-[var(--thread-muted)] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
							还没有默认时间模板。
						</div>
					) : (
						sortedDefaultTimes.map((item) => (
							<div
								key={item.id}
								className="rounded-[12px] bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
							>
								<div className="flex items-start justify-between gap-3">
									<div>
										<p className="mono text-xs uppercase tracking-[0.14em] text-[var(--thread-muted)]">
											{item.startTime} - {item.endTime}
										</p>
										<p className="mt-1 text-base font-bold text-[var(--thread-ink)]">
											{item.activity}
										</p>
										<p className="mt-1 text-xs text-[var(--thread-muted)]">
											{item.category} ·
											{item.daysOfWeek.length > 0
												? ` 周${item.daysOfWeek.map((day) => DAYS_OF_WEEK[day].label).join("/周")}`
												: " 每天"}
										</p>
									</div>
									<div className="flex items-center gap-1">
										<ThreadSwitch
											checked={item.isEnabled}
											disabled={isUpdating}
											onChange={(checked) => {
												void updateDefaultTime(item.id, {
													isEnabled: checked,
												});
											}}
										/>
										<button
											type="button"
											onClick={() => handleEdit(item)}
											className="rounded-full p-2 text-[var(--thread-muted)] hover:bg-[var(--thread-bg)] hover:text-[var(--thread-ink)]"
										>
											<Pencil className="h-4 w-4" />
										</button>
										<button
											type="button"
											onClick={() => handleDelete(item.id)}
											disabled={isDeleting}
											className="rounded-full p-2 text-[var(--thread-muted)] hover:bg-[var(--thread-bg)] hover:text-[var(--thread-ink)]"
										>
											<Trash2 className="h-4 w-4" />
										</button>
									</div>
								</div>
							</div>
						))
					)}
				</div>
			</section>
		</div>
	);
}
