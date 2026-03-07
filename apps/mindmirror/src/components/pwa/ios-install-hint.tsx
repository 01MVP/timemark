"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";

const DISMISS_KEY = "mindmirror:pwa-ios-hint:dismissedAt";
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function isIOSDevice(): boolean {
	const ua = navigator.userAgent;
	const isClassicIOS = /iPad|iPhone|iPod/.test(ua);
	const isIPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
	return isClassicIOS || isIPadOS;
}

function isSafariBrowser(): boolean {
	const ua = navigator.userAgent;
	const hasSafari = /Safari/i.test(ua);
	const isOtherIOSBrowser = /CriOS|FxiOS|EdgiOS|DuckDuckGo|YaBrowser|GSA/i.test(ua);
	return hasSafari && !isOtherIOSBrowser;
}

function isStandaloneMode(): boolean {
	const standaloneMedia = window.matchMedia("(display-mode: standalone)").matches;
	const standaloneNavigator =
		(window.navigator as Navigator & { standalone?: boolean }).standalone === true;
	return standaloneMedia || standaloneNavigator;
}

function isWithinDismissCooldown(): boolean {
	const rawTimestamp = window.localStorage.getItem(DISMISS_KEY);
	if (!rawTimestamp) {
		return false;
	}

	const dismissedAt = Number.parseInt(rawTimestamp, 10);
	if (Number.isNaN(dismissedAt)) {
		return false;
	}

	return Date.now() - dismissedAt < DISMISS_COOLDOWN_MS;
}

export function IOSInstallHint() {
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		if (!isIOSDevice() || !isSafariBrowser() || isStandaloneMode()) {
			return;
		}

		if (isWithinDismissCooldown()) {
			return;
		}

		setVisible(true);
	}, []);

	const handleDismiss = () => {
		window.localStorage.setItem(DISMISS_KEY, Date.now().toString());
		setVisible(false);
	};

	if (!visible) {
		return null;
	}

	return (
		<div className="fixed inset-x-4 bottom-[var(--thread-overlay-bottom)] z-50 rounded-xl border border-[var(--thread-accent)]/25 bg-white p-3 shadow-[0_16px_40px_rgba(0,0,0,0.14)] lg:hidden">
			<div className="flex items-start gap-3">
				<p className="text-sm leading-relaxed text-[var(--thread-ink)]">
					强烈建议：点击 Safari 底部⬆️，选择【添加到主屏幕】，获得 App 般体验！
				</p>
				<button
					type="button"
					onClick={handleDismiss}
					className="rounded-full p-1 text-[var(--thread-muted)] transition-colors hover:bg-[var(--thread-bg)] hover:text-[var(--thread-ink)]"
				>
					<X className="h-4 w-4" />
				</button>
			</div>
		</div>
	);
}
