import { cn } from "@/lib/utils";
import { Button } from "@community/ui/ui/button";
import { Calendar } from "@community/ui/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@community/ui/ui/popover";
import { startOfDay } from "date-fns";
import { zhCN } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import type { RangeValue } from "./page-helpers";

const RANGE_OPTIONS = [
	{ label: "日", value: "day" },
	{ label: "周", value: "week" },
	{ label: "月", value: "month" },
	{ label: "年", value: "year" },
] as const;

const CURRENT_RANGE_LABEL: Record<RangeValue, string> = {
	day: "回到今天",
	week: "回到本周",
	month: "回到本月",
	year: "回到今年",
};

interface StatsDateHeaderProps {
	periodTitle: string;
	pickerLabel: string;
	range: RangeValue;
	isCurrentPeriod: boolean;
	selectedDate: Date;
	maxSelectableDate: Date;
	onRangeChange: (range: RangeValue) => void;
	onShiftPeriod: (direction: -1 | 1) => void;
	onSelectDate: (date: Date) => void;
	onBackToCurrent: () => void;
}

export function StatsDateHeader({
	periodTitle,
	pickerLabel,
	range,
	isCurrentPeriod,
	selectedDate,
	maxSelectableDate,
	onRangeChange,
	onShiftPeriod,
	onSelectDate,
	onBackToCurrent,
}: StatsDateHeaderProps) {
	const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

	return (
		<header className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
			<div>
				<h1 className="hidden text-3xl font-bold tracking-tight text-[var(--thread-ink)] lg:block lg:text-[2rem]">
					洞察分析
				</h1>
				<p className="mono mt-2 text-xs uppercase tracking-[0.16em] text-[var(--thread-muted)]">
					{periodTitle}
				</p>
			</div>

			<div className="flex w-full flex-col gap-2 lg:w-auto lg:items-end">
				<div className="mono inline-flex w-full rounded-full bg-[#e8e6e1] p-1 text-xs lg:w-auto">
					{RANGE_OPTIONS.map((option) => (
						<button
							key={option.value}
							type="button"
							onClick={() => {
								onRangeChange(option.value);
								setIsDatePickerOpen(false);
							}}
							className={cn(
								"flex-1 rounded-full px-4 py-1.5 font-bold transition-all lg:flex-none lg:px-5",
								range === option.value
									? "bg-[var(--thread-ink)] text-white shadow-sm"
									: "text-[var(--thread-muted)] hover:text-[var(--thread-ink)]",
							)}
						>
							{option.label}
						</button>
					))}
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						variant="outline"
						size="icon"
						onClick={() => {
							onShiftPeriod(-1);
							setIsDatePickerOpen(false);
						}}
						className="border-black/15"
					>
						<ChevronLeft className="h-4 w-4" />
					</Button>
					<Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
						<PopoverTrigger asChild>
							<Button
								type="button"
								variant="outline"
								className="h-9 border-black/15 bg-white px-3 text-sm text-[var(--thread-ink)] hover:bg-[var(--thread-bg)]"
							>
								<CalendarDays className="mr-2 h-4 w-4 text-[var(--thread-muted)]" />
								{pickerLabel}
							</Button>
						</PopoverTrigger>
						<PopoverContent
							align="center"
							className="w-auto border-black/10 bg-white p-0"
						>
							<Calendar
								mode="single"
								selected={selectedDate}
								locale={zhCN}
								onSelect={(date) => {
									if (!date) {
										return;
									}
									onSelectDate(startOfDay(date));
									setIsDatePickerOpen(false);
								}}
								disabled={(date) => startOfDay(date) > maxSelectableDate}
							/>
						</PopoverContent>
					</Popover>
					<Button
						type="button"
						variant="outline"
						size="icon"
						onClick={() => {
							onShiftPeriod(1);
							setIsDatePickerOpen(false);
						}}
						disabled={isCurrentPeriod}
						className="border-black/15"
					>
						<ChevronRight className="h-4 w-4" />
					</Button>
					{!isCurrentPeriod ? (
						<Button
							type="button"
							variant="outline"
							onClick={() => {
								onBackToCurrent();
								setIsDatePickerOpen(false);
							}}
							className="border-black/15"
						>
							{CURRENT_RANGE_LABEL[range]}
						</Button>
					) : null}
				</div>
			</div>
		</header>
	);
}
