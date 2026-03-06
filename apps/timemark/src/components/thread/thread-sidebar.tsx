"use client";

import { TimemarkLogo } from "@/components/brand/timemark-logo";
import { cn } from "@/lib/utils";
import { signOut, useSession } from "@/lib/auth-client";
import { Activity, LogOut, Mic, Settings, TrendingUp } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";

interface ThreadSidebarProps {
	className?: string;
}

interface ThreadNavItem {
	href: string;
	label: string;
	icon: ComponentType<{ className?: string }>;
}

const THREAD_NAV_ITEMS: ThreadNavItem[] = [
	{ href: "/thread", label: "今日轨迹", icon: Activity },
	{ href: "/thread/stats", label: "数据洞察", icon: TrendingUp },
	{ href: "/thread/history", label: "解析历史", icon: Mic },
	{ href: "/thread/settings", label: "偏好设置", icon: Settings },
];

export function ThreadSidebar({ className }: ThreadSidebarProps) {
	const pathname = usePathname();
	const { data: session } = useSession();

	const displayName = session?.user?.name || session?.user?.phoneNumber || "TimeMark User";
	const avatarLabel = displayName.slice(0, 1).toUpperCase();

	const handleSignOut = async () => {
		await signOut();
		window.location.href = "/auth/login";
	};

	return (
		<aside
			className={cn(
				"hidden w-[260px] shrink-0 flex-col border-r border-black/5 bg-white px-6 py-10 lg:sticky lg:top-0 lg:flex lg:h-screen",
				className,
			)}
		>
			<div className="mb-12 px-1">
				<TimemarkLogo markClassName="h-11 w-11" />
			</div>

			<nav className="min-h-0 flex-1 space-y-2 overflow-y-auto">
				{THREAD_NAV_ITEMS.map((item) => {
					const Icon = item.icon;
					const isActive =
						pathname === item.href ||
						(item.href !== "/thread" && pathname.startsWith(item.href));

					return (
						<Link
							key={item.href}
							href={item.href}
							className={cn(
								"flex items-center gap-4 rounded-lg px-4 py-3 text-sm font-bold transition-all",
								isActive
									? "bg-[var(--thread-bg)] text-[var(--thread-ink)]"
									: "text-[#888] hover:bg-[var(--thread-bg)] hover:text-[var(--thread-ink)]",
							)}
						>
							<Icon className="h-5 w-5" />
							<span>{item.label}</span>
						</Link>
					);
				})}
			</nav>

			<div className="mt-auto border-t border-black/5 px-3 pt-6">
				<div className="flex items-center gap-3">
					<div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--thread-ink)] text-sm font-bold italic text-white">
						{avatarLabel}
					</div>
					<div className="min-w-0 flex-1">
						<p className="truncate text-sm font-bold text-[var(--thread-ink)]">
							{displayName}
						</p>
						<p className="text-xs text-[var(--thread-muted)]">高级会员 PRO</p>
					</div>
				</div>
				<button
					type="button"
					onClick={handleSignOut}
					className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[var(--thread-muted)] transition-colors hover:text-[var(--thread-ink)]"
				>
					<LogOut className="h-3.5 w-3.5" />
					退出登录
				</button>
			</div>
		</aside>
	);
}
