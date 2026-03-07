import { cn } from "@/lib/utils";
import type { ComponentPropsWithoutRef } from "react";

interface TimemarkLogoMarkProps extends ComponentPropsWithoutRef<"svg"> {
	decorative?: boolean;
}

export function TimemarkLogoMark({
	className,
	decorative = true,
	...props
}: TimemarkLogoMarkProps) {
	return (
		<svg
			viewBox="0 0 64 64"
			className={cn("h-10 w-10", className)}
			role={decorative ? "presentation" : "img"}
			aria-hidden={decorative ? true : undefined}
			aria-label={decorative ? undefined : "MindMirror logo"}
			{...props}
		>
			<rect x="2" y="2" width="60" height="60" rx="14" fill="var(--thread-logo-bg)" />
			<rect
				x="2"
				y="2"
				width="60"
				height="60"
				rx="14"
				stroke="var(--thread-logo-border)"
				strokeWidth="1.2"
			/>
			<line
				x1="32"
				y1="12"
				x2="32"
				y2="46"
				stroke="var(--thread-logo-line)"
				strokeWidth="2.6"
				strokeLinecap="round"
			/>
			<line
				x1="32"
				y1="47"
				x2="32"
				y2="54"
				stroke="var(--thread-logo-future)"
				strokeWidth="2.2"
				strokeLinecap="round"
				strokeDasharray="2.6 2.6"
			/>
			<line
				x1="20"
				y1="17"
				x2="44"
				y2="17"
				stroke="var(--thread-logo-ink)"
				strokeWidth="2.8"
				strokeLinecap="round"
			/>
			<circle cx="32" cy="17" r="6.2" fill="var(--thread-logo-accent)" />
			<circle
				cx="32"
				cy="32"
				r="5.2"
				fill="var(--thread-logo-bg)"
				stroke="var(--thread-logo-ink)"
				strokeWidth="1.8"
			/>
			<circle cx="32" cy="45" r="4.3" fill="var(--thread-logo-ink)" />
		</svg>
	);
}

interface TimemarkLogoProps {
	className?: string;
	markClassName?: string;
	showEnglish?: boolean;
}

export function TimemarkLogo({ className, markClassName, showEnglish = true }: TimemarkLogoProps) {
	return (
		<div className={cn("inline-flex items-center gap-3", className)}>
			<TimemarkLogoMark className={cn("h-10 w-10", markClassName)} />
			<div>
				<p className="text-2xl font-bold leading-none tracking-tight text-[var(--thread-logo-wordmark)]">
					心镜
				</p>
				{showEnglish && (
					<p className="mono mt-1 text-[10px] uppercase tracking-[0.22em] text-[var(--thread-logo-subword)]">
						MindMirror
					</p>
				)}
			</div>
		</div>
	);
}
