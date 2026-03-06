"use client";

import type { TimeBlock } from "@/types";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@community/ui/ui/alert-dialog";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const CATEGORY_OPTIONS = [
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

interface EditTimeBlockPayload {
	startTime: string;
	endTime?: string;
	title?: string;
	activity: string;
	category?: string;
	tags?: string[];
}

interface TimeBlockEditDialogProps {
	block: TimeBlock | null;
	open: boolean;
	submitting?: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (payload: EditTimeBlockPayload) => Promise<void>;
}

interface EditFormSnapshot {
	startTime: string;
	endTime: string;
	title: string;
	activity: string;
	category: string;
	tagsInput: string;
}

function toDateTimeLocalValue(value: Date | string | null): string {
	if (!value) {
		return "";
	}

	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return "";
	}

	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	const hour = String(date.getHours()).padStart(2, "0");
	const minute = String(date.getMinutes()).padStart(2, "0");
	return `${year}-${month}-${day}T${hour}:${minute}`;
}

export function TimeBlockEditDialog({
	block,
	open,
	submitting = false,
	onOpenChange,
	onSubmit,
}: TimeBlockEditDialogProps) {
	const [startTime, setStartTime] = useState("");
	const [endTime, setEndTime] = useState("");
	const [title, setTitle] = useState("");
	const [activity, setActivity] = useState("");
	const [category, setCategory] = useState("其他");
	const [tagsInput, setTagsInput] = useState("");
	const [initialSnapshot, setInitialSnapshot] = useState<EditFormSnapshot | null>(null);
	const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);

	useEffect(() => {
		if (!block || !open) {
			return;
		}

		const snapshot: EditFormSnapshot = {
			startTime: toDateTimeLocalValue(block.startTime),
			endTime: toDateTimeLocalValue(block.endTime),
			title: block.title ?? "",
			activity: block.activity,
			category: block.category || "其他",
			tagsInput: block.tags.join(", "),
		};

		setStartTime(snapshot.startTime);
		setEndTime(snapshot.endTime);
		setTitle(snapshot.title);
		setActivity(snapshot.activity);
		setCategory(snapshot.category);
		setTagsInput(snapshot.tagsInput);
		setInitialSnapshot(snapshot);
	}, [block, open]);

	useEffect(() => {
		if (open) {
			return;
		}
		setIsDiscardDialogOpen(false);
		setInitialSnapshot(null);
	}, [open]);

	const hasUnsavedChanges =
		initialSnapshot !== null &&
		(startTime !== initialSnapshot.startTime ||
			endTime !== initialSnapshot.endTime ||
			title !== initialSnapshot.title ||
			activity !== initialSnapshot.activity ||
			category !== initialSnapshot.category ||
			tagsInput !== initialSnapshot.tagsInput);

	const requestClose = () => {
		if (submitting) {
			return;
		}
		if (hasUnsavedChanges) {
			setIsDiscardDialogOpen(true);
			return;
		}
		onOpenChange(false);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();

		if (!block) {
			return;
		}

		const trimmedActivity = activity.trim();
		if (!trimmedActivity) {
			toast.error("活动内容不能为空");
			return;
		}

		const parsedStartTime = new Date(startTime);
		if (Number.isNaN(parsedStartTime.getTime())) {
			toast.error("开始时间格式不正确");
			return;
		}

		let endTimeIso: string | undefined;
		if (endTime) {
			const parsedEndTime = new Date(endTime);
			if (Number.isNaN(parsedEndTime.getTime())) {
				toast.error("结束时间格式不正确");
				return;
			}

			if (parsedEndTime <= parsedStartTime) {
				toast.error("结束时间必须晚于开始时间");
				return;
			}
			endTimeIso = parsedEndTime.toISOString();
		}

		const tags = tagsInput
			.split(/[，,]/)
			.map((tag) => tag.trim())
			.filter((tag) => tag.length > 0);
		const trimmedTitle = title.trim();
		const originalTitle = block.title?.trim() ?? "";
		const nextTitle =
			trimmedTitle.length > 0 ? trimmedTitle : originalTitle.length > 0 ? "" : undefined;

		await onSubmit({
			startTime: parsedStartTime.toISOString(),
			endTime: endTimeIso,
			title: nextTitle,
			activity: trimmedActivity,
			category,
			tags,
		});
	};

	return (
		<>
			<Dialog
				open={open}
				onOpenChange={(nextOpen) => {
					if (nextOpen) {
						onOpenChange(true);
						return;
					}
					requestClose();
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>编辑时间记录</DialogTitle>
						<DialogDescription>
							你可以手动修改标题、时间、活动和分类信息。
						</DialogDescription>
					</DialogHeader>

					<form className="space-y-4" onSubmit={handleSubmit}>
						<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
							<div className="space-y-2">
								<Label htmlFor="edit-start-time">开始时间</Label>
								<Input
									id="edit-start-time"
									type="datetime-local"
									value={startTime}
									onChange={(e) => setStartTime(e.target.value)}
									required
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="edit-end-time">结束时间</Label>
								<Input
									id="edit-end-time"
									type="datetime-local"
									value={endTime}
									onChange={(e) => setEndTime(e.target.value)}
								/>
							</div>
						</div>

						<div className="space-y-2">
							<Label htmlFor="edit-title">标题</Label>
							<Input
								id="edit-title"
								value={title}
								onChange={(e) => setTitle(e.target.value)}
								placeholder="例如：晨会复盘"
								maxLength={20}
							/>
						</div>

						<div className="space-y-2">
							<Label htmlFor="edit-activity">活动内容</Label>
							<Input
								id="edit-activity"
								value={activity}
								onChange={(e) => setActivity(e.target.value)}
								placeholder="例如：写周报、开会、吃午饭"
								required
							/>
						</div>

						<div className="space-y-2">
							<Label htmlFor="edit-category">分类</Label>
							<Select
								value={category}
								onValueChange={setCategory}
								disabled={submitting}
							>
								<SelectTrigger id="edit-category" className="w-full">
									<SelectValue placeholder="选择分类" />
								</SelectTrigger>
								<SelectContent>
									{CATEGORY_OPTIONS.map((item) => (
										<SelectItem key={item} value={item}>
											{item}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<div className="space-y-2">
							<Label htmlFor="edit-tags">标签（逗号分隔）</Label>
							<Input
								id="edit-tags"
								value={tagsInput}
								onChange={(e) => setTagsInput(e.target.value)}
								placeholder="例如：会议, 客户, 项目A"
							/>
						</div>

						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={requestClose}
								disabled={submitting}
							>
								取消
							</Button>
							<Button type="submit" disabled={submitting}>
								{submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
								保存
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			<AlertDialog open={isDiscardDialogOpen} onOpenChange={setIsDiscardDialogOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>放弃本次修改？</AlertDialogTitle>
						<AlertDialogDescription>
							你有未保存的更改，关闭后这些修改将会丢失。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>继续编辑</AlertDialogCancel>
						<AlertDialogAction
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
							onClick={() => {
								setIsDiscardDialogOpen(false);
								onOpenChange(false);
							}}
						>
							放弃修改
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
