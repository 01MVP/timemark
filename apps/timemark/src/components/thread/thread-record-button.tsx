"use client";

import { useThreadPrimaryRecorderAction } from "@/components/thread/use-thread-primary-recorder-action";
import { useThreadUI } from "@/components/thread/thread-ui-context";
import { cn } from "@/lib/utils";
import { Loader2, Mic, Square } from "lucide-react";

export function ThreadRecordButton() {
	const { isRecorderOpen } = useThreadUI();
	const primaryRecorderAction = useThreadPrimaryRecorderAction();
	const iconClassName = cn(
		"h-7 w-7",
		primaryRecorderAction.iconState === "processing" && "animate-spin",
	);
	const Icon =
		primaryRecorderAction.iconState === "processing"
			? Loader2
			: primaryRecorderAction.iconState === "recording"
				? Square
				: Mic;

	return (
		<button
			type="button"
			aria-label={primaryRecorderAction.actionLabel}
			onClick={primaryRecorderAction.handlePrimaryAction}
			disabled={primaryRecorderAction.isDisabled}
			className={cn(
				"group fixed bottom-10 right-10 z-40 hidden h-20 w-20 items-center justify-center rounded-full text-white shadow-[0_20px_40px_rgba(0,0,0,0.2)] transition-all disabled:cursor-not-allowed disabled:opacity-80 lg:flex",
				isRecorderOpen
					? "bg-[var(--thread-accent)]"
					: "bg-[var(--thread-ink)] hover:scale-105 hover:bg-[var(--thread-accent)]",
			)}
		>
			<Icon className={iconClassName} />
			<span className="pointer-events-none absolute -top-11 right-0 rounded bg-black px-3 py-1 text-xs opacity-0 transition-all group-hover:-top-12 group-hover:opacity-100">
				{primaryRecorderAction.actionLabel}
			</span>
		</button>
	);
}
