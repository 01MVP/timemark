import type { ReactNode } from "react";
import {
	Audio,
	AbsoluteFill,
	Easing,
	Img,
	Sequence,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";
import { loadFont as loadNotoSerifSC } from "@remotion/google-fonts/NotoSerifSC";
import { loadFont as loadSpaceMono } from "@remotion/google-fonts/SpaceMono";

const { fontFamily: serifFont, waitUntilDone: waitUntilSerifLoaded } = loadNotoSerifSC("normal", {
	weights: ["400", "700"],
	ignoreTooManyRequestsWarning: true,
});
const { fontFamily: monoFont, waitUntilDone: waitUntilMonoLoaded } = loadSpaceMono("normal", {
	weights: ["400", "700"],
	subsets: ["latin"],
});
void waitUntilSerifLoaded();
void waitUntilMonoLoaded();

const SERIF_STACK = `${serifFont}, "PingFang SC", serif`;
const MONO_STACK = `${monoFont}, "SFMono-Regular", monospace`;

const COLORS = {
	bg: "#f6f5f2",
	ink: "#2c2926",
	accent: "#b92b27",
	muted: "#999999",
	card: "#ffffff",
	line: "rgba(44, 41, 38, 0.16)",
	gold: "#facc15",
	blue: "#3b82f6",
	green: "#10b981",
	purple: "#8b5cf6",
};

interface SceneShellProps {
	children: ReactNode;
	durationInFrames: number;
}

interface CardProps {
	width: number;
	height: number;
	children: ReactNode;
}

interface HeaderStripProps {
	route: string;
	title: string;
	subtitle: string;
}

interface TimelineRowProps {
	index: number;
	time: string;
	title: string;
	detail: string;
	badge: string;
	active?: boolean;
}

interface BarItem {
	label: string;
	value: number;
	color: string;
}

const DAILY_BARS: BarItem[] = [
	{ label: "周一", value: 0.58, color: COLORS.blue },
	{ label: "周二", value: 0.76, color: COLORS.accent },
	{ label: "周三", value: 0.48, color: COLORS.green },
	{ label: "周四", value: 0.9, color: COLORS.purple },
	{ label: "周五", value: 0.7, color: COLORS.gold },
];

const getSceneOpacity = (frame: number, durationInFrames: number): number => {
	return interpolate(frame, [0, 18, durationInFrames - 22, durationInFrames], [0, 1, 1, 0], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: Easing.inOut(Easing.quad),
	});
};

const AmbientBackground = () => {
	const frame = useCurrentFrame();
	const shift = interpolate(frame, [0, 360], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	return (
		<AbsoluteFill>
			<div
				style={{
					position: "absolute",
					top: -180,
					left: interpolate(shift, [0, 1], [-80, 20]),
					width: 540,
					height: 540,
					borderRadius: "50%",
					background:
						"radial-gradient(circle, rgba(185,43,39,0.2), rgba(185,43,39,0) 68%)",
					filter: "blur(2px)",
				}}
			/>
			<div
				style={{
					position: "absolute",
					bottom: -230,
					right: interpolate(shift, [0, 1], [-30, 70]),
					width: 620,
					height: 620,
					borderRadius: "50%",
					background:
						"radial-gradient(circle, rgba(59,130,246,0.2), rgba(59,130,246,0) 70%)",
					filter: "blur(2px)",
				}}
			/>
		</AbsoluteFill>
	);
};

const SceneShell = ({ children, durationInFrames }: SceneShellProps) => {
	const frame = useCurrentFrame();
	const opacity = getSceneOpacity(frame, durationInFrames);
	const y = interpolate(frame, [0, 18], [24, 0], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: Easing.out(Easing.cubic),
	});

	return (
		<AbsoluteFill
			style={{
				opacity,
				transform: `translateY(${y}px)`,
				justifyContent: "center",
				alignItems: "center",
			}}
		>
			{children}
		</AbsoluteFill>
	);
};

const Card = ({ width, height, children }: CardProps) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const scale = interpolate(
		spring({
			fps,
			frame,
			config: { damping: 200 },
			durationInFrames: 28,
		}),
		[0, 1],
		[0.92, 1],
	);

	return (
		<div
			style={{
				width,
				height,
				borderRadius: 28,
				background: "rgba(255,255,255,0.86)",
				boxShadow: "0 24px 60px rgba(44,41,38,0.14)",
				border: "1px solid rgba(255,255,255,0.75)",
				backdropFilter: "blur(8px)",
				overflow: "hidden",
				transform: `scale(${scale})`,
			}}
		>
			{children}
		</div>
	);
};

const HeaderStrip = ({ route, title, subtitle }: HeaderStripProps) => {
	const frame = useCurrentFrame();
	const routeOpacity = interpolate(frame, [4, 18], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	return (
		<div
			style={{
				padding: "24px 28px",
				borderBottom: `1px solid ${COLORS.line}`,
				display: "flex",
				alignItems: "center",
				justifyContent: "space-between",
				fontFamily: SERIF_STACK,
			}}
		>
			<div>
				<div
					style={{
						fontSize: 28,
						fontWeight: 700,
						letterSpacing: "-0.02em",
						color: COLORS.ink,
					}}
				>
					{title}
				</div>
				<div
					style={{
						marginTop: 6,
						fontSize: 13,
						letterSpacing: "0.16em",
						textTransform: "uppercase",
						color: COLORS.muted,
					}}
				>
					{subtitle}
				</div>
			</div>
			<div
				style={{
					padding: "8px 14px",
					borderRadius: 999,
					background: "rgba(44,41,38,0.07)",
					fontSize: 14,
					fontWeight: 600,
					color: COLORS.ink,
					opacity: routeOpacity,
				}}
			>
				{route}
			</div>
		</div>
	);
};

const TimelineRow = ({ index, time, title, detail, badge, active = false }: TimelineRowProps) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const appear = spring({
		frame: frame - index * 6,
		fps,
		config: { damping: 200 },
		durationInFrames: 22,
	});
	const opacity = interpolate(appear, [0, 1], [0, 1]);
	const x = interpolate(appear, [0, 1], [36, 0]);

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "120px 24px 1fr",
				columnGap: 18,
				alignItems: "start",
				opacity,
				transform: `translateX(${x}px)`,
			}}
		>
			<div
				style={{
					paddingTop: 8,
					fontSize: 14,
					fontWeight: 600,
					color: active ? COLORS.accent : COLORS.muted,
					fontFamily: MONO_STACK,
				}}
			>
				{time}
			</div>
			<div
				style={{
					position: "relative",
					display: "flex",
					justifyContent: "center",
					paddingTop: 10,
				}}
			>
				<div
					style={{
						position: "absolute",
						top: 14,
						left: "50%",
						transform: "translateX(-50%)",
						width: 1,
						height: 98,
						background: COLORS.line,
					}}
				/>
				<div
					style={{
						width: 10,
						height: 10,
						borderRadius: "50%",
						background: active ? COLORS.accent : COLORS.bg,
						border: `2px solid ${active ? COLORS.accent : COLORS.ink}`,
						boxShadow: active ? "0 0 0 10px rgba(185,43,39,0.16)" : "none",
					}}
				/>
			</div>
			<div
				style={{
					padding: "14px 16px",
					borderRadius: 14,
					border: "1px solid rgba(44,41,38,0.07)",
					background: COLORS.card,
					boxShadow: "0 5px 18px rgba(44,41,38,0.05)",
				}}
			>
				<div
					style={{
						fontSize: 19,
						fontWeight: 700,
						color: COLORS.ink,
					}}
				>
					{title}
				</div>
				<div
					style={{
						marginTop: 5,
						fontSize: 14,
						color: "rgba(44,41,38,0.66)",
						lineHeight: 1.4,
					}}
				>
					{detail}
				</div>
				<div
					style={{
						marginTop: 9,
						display: "inline-flex",
						padding: "4px 8px",
						borderRadius: 8,
						fontSize: 11,
						letterSpacing: "0.08em",
						textTransform: "uppercase",
						color: "rgba(44,41,38,0.62)",
						background: "rgba(44,41,38,0.07)",
					}}
				>
					{badge}
				</div>
			</div>
		</div>
	);
};

const IntroScene = ({ durationInFrames }: { durationInFrames: number }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const titleProgress = spring({
		frame,
		fps,
		config: { damping: 200 },
		durationInFrames: 30,
	});
	const titleY = interpolate(titleProgress, [0, 1], [26, 0]);
	const shineX = interpolate(frame, [0, durationInFrames], [-280, 460], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	return (
		<SceneShell durationInFrames={durationInFrames}>
			<div
				style={{
					width: 1180,
					height: 620,
					borderRadius: 34,
					background:
						"linear-gradient(145deg, rgba(255,255,255,0.96), rgba(255,255,255,0.82))",
					boxShadow: "0 32px 80px rgba(44,41,38,0.15)",
					position: "relative",
					overflow: "hidden",
					display: "grid",
					placeItems: "center",
					fontFamily: SERIF_STACK,
				}}
			>
				<div
					style={{
						position: "absolute",
						inset: -220,
						background:
							"radial-gradient(circle, rgba(185,43,39,0.18), rgba(185,43,39,0) 64%)",
						transform: `translateX(${shineX}px)`,
					}}
				/>
				<div
					style={{
						position: "absolute",
						top: 46,
						left: 46,
						display: "flex",
						alignItems: "center",
						gap: 14,
					}}
				>
					<Img
						src={staticFile("icon-192.png")}
						style={{
							width: 58,
							height: 58,
							borderRadius: 14,
							boxShadow: "0 12px 26px rgba(44,41,38,0.16)",
						}}
					/>
					<div
						style={{
							fontSize: 26,
							fontWeight: 700,
							letterSpacing: "-0.02em",
							color: COLORS.ink,
						}}
					>
						时刻（TimeMark）
					</div>
				</div>
				<div
					style={{
						textAlign: "center",
						transform: `translateY(${titleY}px)`,
					}}
				>
					<div
						style={{
							fontSize: 74,
							fontWeight: 800,
							color: COLORS.ink,
							letterSpacing: "-0.03em",
						}}
					>
						时刻
					</div>
					<div
						style={{
							marginTop: 18,
							fontSize: 28,
							lineHeight: 1.4,
							color: "rgba(44,41,38,0.73)",
						}}
					>
						语音驱动的时间记录与智能复盘
					</div>
					<div
						style={{
							marginTop: 28,
							display: "inline-flex",
							alignItems: "center",
							gap: 10,
							padding: "12px 20px",
							borderRadius: 999,
							background: "rgba(185,43,39,0.12)",
							color: COLORS.accent,
							fontSize: 15,
							fontWeight: 700,
							letterSpacing: "0.12em",
							textTransform: "uppercase",
						}}
					>
						每一个时刻，都值得被看见
					</div>
				</div>
			</div>
		</SceneShell>
	);
};

const ThreadScene = ({ durationInFrames }: { durationInFrames: number }) => {
	const frame = useCurrentFrame();
	const pulse = interpolate(frame % 24, [0, 12, 24], [1, 1.08, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	return (
		<SceneShell durationInFrames={durationInFrames}>
			<Card width={1420} height={860}>
				<HeaderStrip route="时间线" title="今日" subtitle="语音时间线，一眼回顾" />
				<div
					style={{
						padding: "28px 32px",
						display: "grid",
						gap: 20,
						fontFamily: SERIF_STACK,
					}}
				>
					<TimelineRow
						index={0}
						time="08:30 - 09:45"
						title="深度工作"
						detail="完善 API 路由并优化登录体验细节"
						badge="工作 75 分钟"
					/>
					<TimelineRow
						index={1}
						time="10:00 - 10:35"
						title="团队同步"
						detail="每周计划、风险评审与迭代排期对齐"
						badge="协作 35 分钟"
					/>
					<TimelineRow
						index={2}
						time="11:00 - 现在"
						title="原型验证"
						detail="语音录入、补录编辑与交互体验走查"
						badge="进行中"
						active
					/>
				</div>
				<div
					style={{
						position: "absolute",
						right: 34,
						bottom: 28,
						display: "flex",
						alignItems: "center",
						gap: 14,
						padding: "8px 16px 8px 10px",
						borderRadius: 999,
						background: "rgba(185,43,39,0.1)",
						color: COLORS.accent,
						fontFamily: MONO_STACK,
						fontSize: 14,
						fontWeight: 700,
					}}
				>
					<div
						style={{
							width: 40,
							height: 40,
							borderRadius: "50%",
							background: COLORS.accent,
							transform: `scale(${pulse})`,
							display: "grid",
							placeItems: "center",
							color: "white",
							fontSize: 16,
						}}
					>
						录
					</div>
					实时录音
				</div>
			</Card>
		</SceneShell>
	);
};

const StatsScene = ({ durationInFrames }: { durationInFrames: number }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const donutRotate = interpolate(frame, [0, durationInFrames], [0, 24], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	return (
		<SceneShell durationInFrames={durationInFrames}>
			<Card width={1420} height={860}>
				<HeaderStrip route="洞察页" title="洞察" subtitle="专注分布与生活平衡" />
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1.1fr 1fr",
						columnGap: 26,
						padding: "28px 32px 26px",
						fontFamily: SERIF_STACK,
					}}
				>
					<div
						style={{
							borderRadius: 18,
							border: "1px solid rgba(44,41,38,0.07)",
							padding: "20px 22px 18px",
							background: COLORS.card,
						}}
					>
						<div
							style={{
								fontSize: 12,
								letterSpacing: "0.14em",
								textTransform: "uppercase",
								color: COLORS.muted,
							}}
						>
							专注总时长
						</div>
						<div
							style={{
								marginTop: 10,
								fontSize: 68,
								lineHeight: 1,
								fontWeight: 700,
								color: COLORS.ink,
							}}
						>
							42.5 小时
						</div>
						<div
							style={{
								marginTop: 16,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
							}}
						>
							<div
								style={{
									width: 198,
									height: 198,
									borderRadius: "50%",
									background: `conic-gradient(${COLORS.accent} 0% 41%, ${COLORS.blue} 41% 67%, ${COLORS.green} 67% 87%, ${COLORS.gold} 87% 100%)`,
									transform: `rotate(${donutRotate}deg)`,
									display: "grid",
									placeItems: "center",
								}}
							>
								<div
									style={{
										width: 122,
										height: 122,
										borderRadius: "50%",
										background: COLORS.card,
										display: "grid",
										placeItems: "center",
										fontWeight: 700,
										fontSize: 24,
										color: COLORS.ink,
									}}
								>
									本周
								</div>
							</div>
						</div>
					</div>

					<div
						style={{
							display: "grid",
							gap: 16,
						}}
					>
						<div
							style={{
								borderRadius: 18,
								border: "1px solid rgba(44,41,38,0.07)",
								background: COLORS.card,
								padding: "18px 16px 14px",
							}}
						>
							<div
								style={{
									fontSize: 12,
									letterSpacing: "0.14em",
									textTransform: "uppercase",
									color: COLORS.muted,
								}}
							>
								每日趋势
							</div>
							<div
								style={{
									marginTop: 14,
									display: "grid",
									gridTemplateColumns: "repeat(5, 1fr)",
									alignItems: "end",
									gap: 9,
									height: 150,
								}}
							>
								{DAILY_BARS.map((item, index) => {
									const progress = spring({
										fps,
										frame: frame - 8 - index * 3,
										config: { damping: 200 },
										durationInFrames: 26,
									});
									const barHeight = interpolate(
										progress,
										[0, 1],
										[18, 18 + item.value * 116],
									);

									return (
										<div
											key={item.label}
											style={{
												display: "grid",
												justifyItems: "center",
												gap: 8,
											}}
										>
											<div
												style={{
													width: 34,
													height: barHeight,
													borderRadius: 12,
													background: item.color,
													boxShadow: "0 10px 18px rgba(44,41,38,0.12)",
												}}
											/>
											<div
												style={{
													fontSize: 11,
													color: COLORS.muted,
													fontFamily: MONO_STACK,
												}}
											>
												{item.label}
											</div>
										</div>
									);
								})}
							</div>
						</div>

						<div
							style={{
								borderRadius: 18,
								border: "1px solid rgba(44,41,38,0.07)",
								background: COLORS.card,
								padding: "18px 16px",
							}}
						>
							<div
								style={{
									fontSize: 12,
									letterSpacing: "0.14em",
									textTransform: "uppercase",
									color: COLORS.muted,
								}}
							>
								智能复盘
							</div>
							<div
								style={{
									marginTop: 10,
									fontSize: 17,
									fontWeight: 600,
									lineHeight: 1.45,
									color: COLORS.ink,
								}}
							>
								本周深度专注提升 18%。建议保持上午深度工作节奏，下午增加一个
								短时恢复窗口，让效率更稳定。
							</div>
						</div>
					</div>
				</div>
			</Card>
		</SceneShell>
	);
};

const OutroScene = ({ durationInFrames }: { durationInFrames: number }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const logoScale = interpolate(
		spring({
			frame,
			fps,
			config: { damping: 200 },
			durationInFrames: 28,
		}),
		[0, 1],
		[0.88, 1],
	);

	return (
		<SceneShell durationInFrames={durationInFrames}>
			<div
				style={{
					display: "grid",
					justifyItems: "center",
					gap: 22,
					fontFamily: SERIF_STACK,
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 16,
						padding: "14px 22px",
						borderRadius: 999,
						background: "rgba(255,255,255,0.8)",
						boxShadow: "0 20px 40px rgba(44,41,38,0.12)",
						transform: `scale(${logoScale})`,
					}}
				>
					<Img
						src={staticFile("icon-192.png")}
						style={{
							width: 48,
							height: 48,
							borderRadius: 12,
						}}
					/>
					<div
						style={{
							fontSize: 34,
							fontWeight: 800,
							color: COLORS.ink,
							letterSpacing: "-0.02em",
						}}
					>
						时刻（TimeMark）
					</div>
				</div>
				<div
					style={{
						fontSize: 48,
						fontWeight: 800,
						color: COLORS.ink,
						textAlign: "center",
						letterSpacing: "-0.02em",
					}}
				>
					时刻
				</div>
				<div
					style={{
						fontSize: 20,
						color: "rgba(44,41,38,0.7)",
					}}
				>
					时刻 TimeMark · 从语音记录到清晰复盘，一气呵成
				</div>
			</div>
		</SceneShell>
	);
};

export const TimeTrackerPromo = () => {
	const { fps } = useVideoConfig();
	const introFrames = Math.round(3.5 * fps);
	const threadFrames = Math.round(4.0 * fps);
	const statsFrames = Math.round(3.5 * fps);
	const outroFrames = Math.round(2.0 * fps);

	return (
		<AbsoluteFill
			style={{
				background:
					"radial-gradient(circle at 25% 20%, #ffffff 0%, #f6f5f2 52%, #ece8df 100%)",
				overflow: "hidden",
			}}
		>
			<AmbientBackground />
			<Audio src={staticFile("audio/timemark-light.mp3")} volume={0.3} />
			<Sequence from={0} durationInFrames={introFrames} premountFor={Math.round(1 * fps)}>
				<IntroScene durationInFrames={introFrames} />
			</Sequence>
			<Sequence
				from={Math.round(2.8 * fps)}
				durationInFrames={threadFrames}
				premountFor={Math.round(1 * fps)}
			>
				<ThreadScene durationInFrames={threadFrames} />
			</Sequence>
			<Sequence
				from={Math.round(6.4 * fps)}
				durationInFrames={statsFrames}
				premountFor={Math.round(1 * fps)}
			>
				<StatsScene durationInFrames={statsFrames} />
			</Sequence>
			<Sequence
				from={Math.round(9.8 * fps)}
				durationInFrames={outroFrames}
				premountFor={Math.round(1 * fps)}
			>
				<OutroScene durationInFrames={outroFrames} />
			</Sequence>
		</AbsoluteFill>
	);
};
