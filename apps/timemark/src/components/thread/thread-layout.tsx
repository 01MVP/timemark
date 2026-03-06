"use client";

import { ThreadDock } from "@/components/thread/thread-dock";
import { ThreadHeader } from "@/components/thread/thread-header";
import { ThreadSidebar } from "@/components/thread/thread-sidebar";
import { ThreadUIProvider, useThreadUI } from "@/components/thread/thread-ui-context";
import { IOSInstallHint } from "@/components/pwa/ios-install-hint";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function ThreadLayout({ children }: { children: React.ReactNode }) {
	return (
		<ThreadUIProvider>
			<ThreadLayoutShell>{children}</ThreadLayoutShell>
		</ThreadUIProvider>
	);
}

function ThreadLayoutShell({ children }: { children: React.ReactNode }) {
	const pathname = usePathname();
	const { closeRecorder } = useThreadUI();
	const isHome = pathname === "/thread";

	useEffect(() => {
		if (!isHome) {
			closeRecorder();
		}
	}, [isHome, closeRecorder]);

	useEffect(() => {
		document.body.classList.add("thread-shell-active");
		return () => {
			document.body.classList.remove("thread-shell-active");
		};
	}, []);

	return (
		<div className="min-h-screen bg-[var(--thread-bg)] text-[var(--thread-ink)] lg:flex">
			<ThreadSidebar />

			<div className="relative flex min-h-screen flex-1 flex-col">
				{!isHome && <ThreadHeader />}
				<main
					className={cn(
						"no-scrollbar flex-1 overflow-y-auto px-6 pb-32 lg:px-12 lg:pb-12 lg:pt-12",
						isHome ? "pt-8" : "pt-24",
					)}
				>
					{children}
				</main>
				<IOSInstallHint />
				<ThreadDock />
			</div>
		</div>
	);
}
