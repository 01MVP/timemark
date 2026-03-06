import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type StatsCardVariant = "default" | "muted" | "dark";

const CARD_VARIANT_CLASSES: Record<StatsCardVariant, string> = {
	default: "bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] sm:p-6",
	muted: "border border-black/5 bg-[#fafafa] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] sm:p-6",
	dark: "bg-[var(--thread-ink)] p-6 text-white shadow-[0_10px_30px_rgba(0,0,0,0.16)]",
};

const TITLE_CLASSES: Record<StatsCardVariant, string> = {
	default: "mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]",
	muted: "mono text-[11px] uppercase tracking-[0.14em] text-[var(--thread-muted)]",
	dark: "mono text-[11px] uppercase tracking-[0.14em] text-white/50",
};

const DESCRIPTION_CLASSES: Record<StatsCardVariant, string> = {
	default: "mt-2 text-xs text-[var(--thread-muted)]",
	muted: "mt-2 text-xs text-[var(--thread-muted)]",
	dark: "mt-2 text-xs text-white/70",
};

interface StatsCardProps {
	title: string;
	description?: string;
	headerRight?: ReactNode;
	children: ReactNode;
	variant?: StatsCardVariant;
	className?: string;
	contentClassName?: string;
}

export function StatsCard({
	title,
	description,
	headerRight,
	children,
	variant = "default",
	className,
	contentClassName,
}: StatsCardProps) {
	return (
		<div className={cn("rounded-[12px]", CARD_VARIANT_CLASSES[variant], className)}>
			<div className="flex items-start justify-between gap-3">
				<div>
					<p className={TITLE_CLASSES[variant]}>{title}</p>
					{description ? (
						<p className={DESCRIPTION_CLASSES[variant]}>{description}</p>
					) : null}
				</div>
				{headerRight}
			</div>
			<div className={cn("mt-4", contentClassName)}>{children}</div>
		</div>
	);
}
