import type { Metadata, Viewport } from "next";
import { Noto_Serif_SC, Space_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@community/ui/ui/sonner";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";

const notoSerif = Noto_Serif_SC({
	subsets: ["latin"],
	weight: ["300", "500", "700"],
	variable: "--font-thread-serif",
});

const spaceMono = Space_Mono({
	subsets: ["latin"],
	weight: ["400", "700"],
	variable: "--font-thread-mono",
});

export const metadata: Metadata = {
	applicationName: "心镜 MindMirror",
	title: "心镜 — MindMirror",
	description: "每天语音记录所思所想，夜间自动获得 AI 镜像报告与行动建议",
	manifest: "/manifest.json",
	appleWebApp: {
		capable: true,
		statusBarStyle: "black-translucent",
		title: "心镜",
	},
	icons: {
		icon: [
			{ url: "/favicon.ico", sizes: "any" },
			{
				url: "/favicon-32x32.png",
				sizes: "32x32",
				type: "image/png",
				media: "(prefers-color-scheme: light)",
			},
			{
				url: "/favicon-16x16.png",
				sizes: "16x16",
				type: "image/png",
				media: "(prefers-color-scheme: light)",
			},
			{
				url: "/favicon-dark-32x32.png",
				sizes: "32x32",
				type: "image/png",
				media: "(prefers-color-scheme: dark)",
			},
			{
				url: "/favicon-dark-16x16.png",
				sizes: "16x16",
				type: "image/png",
				media: "(prefers-color-scheme: dark)",
			},
		],
		apple: [
			{
				url: "/apple-touch-icon.png",
				sizes: "180x180",
				type: "image/png",
			},
			{
				url: "/apple-touch-icon-dark.png",
				sizes: "180x180",
				type: "image/png",
				media: "(prefers-color-scheme: dark)",
			},
		],
		shortcut: ["/favicon.ico"],
	},
};

export const viewport: Viewport = {
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: "#f6f5f2" },
		{ media: "(prefers-color-scheme: dark)", color: "#1a1816" },
	],
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="zh-CN">
			<body
				className={`${notoSerif.variable} ${spaceMono.variable} bg-background text-foreground antialiased`}
			>
				<ServiceWorkerRegister />
				{children}
				<Toaster
					mobileOffset={{
						left: 16,
						right: 16,
						bottom: "var(--thread-toast-mobile-bottom)",
					}}
				/>
			</body>
		</html>
	);
}
