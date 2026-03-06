"use client";

import { useThreadPrimaryRecorderAction } from "@/components/thread/use-thread-primary-recorder-action";
import { cn } from "@/lib/utils";
import { Activity, Loader2, Mic, Settings, Square, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useThreadUI } from "@/components/thread/thread-ui-context";

export function ThreadDock() {
	const pathname = usePathname();
	const router = useRouter();
	const { closeRecorder } = useThreadUI();
	const primaryRecorderAction = useThreadPrimaryRecorderAction();

	const isHome = pathname === "/thread";
	const isStats = pathname.startsWith("/thread/stats");
	const isSettings = pathname.startsWith("/thread/settings");
	const PrimaryActionIcon =
		primaryRecorderAction.iconState === "processing"
			? Loader2
			: primaryRecorderAction.iconState === "recording"
				? Square
				: Mic;

	return (
		<nav className="fixed bottom-[var(--thread-dock-bottom)] left-1/2 z-50 flex -translate-x-1/2 items-center gap-6 rounded-full bg-[rgba(44,41,38,0.95)] px-5 py-2 shadow-[0_20px_40px_rgba(0,0,0,0.15)] backdrop-blur-[10px] lg:hidden">
			<Link
				href="/thread/stats"
				onClick={closeRecorder}
				className={cn(
					"flex h-10 w-10 items-center justify-center rounded-full transition-all",
					isStats
						? "bg-white/10 text-white"
						: "text-white/45 hover:bg-white/10 hover:text-white",
				)}
			>
				<Activity className="h-5 w-5" />
			</Link>

			{isHome ? (
				<button
					type="button"
					aria-label={primaryRecorderAction.actionLabel}
					onClick={primaryRecorderAction.handlePrimaryAction}
					disabled={primaryRecorderAction.isDisabled}
					className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--thread-accent)] text-white shadow-[0_10px_20px_rgba(185,43,39,0.35)] transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-80"
				>
					<PrimaryActionIcon
						className={cn(
							"h-6 w-6",
							primaryRecorderAction.iconState === "processing" && "animate-spin",
						)}
					/>
				</button>
			) : (
				<button
					type="button"
					onClick={() => {
						closeRecorder();
						if (window.history.length > 1) {
							router.back();
							return;
						}
						router.push("/thread");
					}}
					className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--thread-accent)] text-white shadow-[0_10px_20px_rgba(185,43,39,0.35)] transition-transform active:scale-95"
				>
					<X className="h-6 w-6" />
				</button>
			)}

			<Link
				href="/thread/settings"
				onClick={closeRecorder}
				className={cn(
					"flex h-10 w-10 items-center justify-center rounded-full transition-all",
					isSettings
						? "bg-white/10 text-white"
						: "text-white/45 hover:bg-white/10 hover:text-white",
				)}
			>
				<Settings className="h-5 w-5" />
			</Link>
		</nav>
	);
}
