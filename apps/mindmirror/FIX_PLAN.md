# Time Tracker 修复方案

## 问题总结

### 🔴 严重问题（会导致应用崩溃）

1. **认证中间件类型错误** (`src/server/middleware/auth.ts`)
   - `requireAuth` 函数在认证失败时返回 Response 对象，但调用方期望 Session 对象
   - 导致所有 API 路由在未登录时返回错误的响应类型
   - **影响**: 所有需要认证的 API 都会失败

2. **所有 API 路由的认证检查错误**
   - `voice.ts`, `time-blocks.ts`, `reports.ts` 都使用了错误的认证模式
   - 代码: `const session = await requireAuth(c); if (!session.user) return session;`
   - **影响**: 运行时类型错误，API 无法正常工作

### 🟡 中等问题（影响用户体验）

3. **Landing Page 逻辑错误** (`src/app/page.tsx`)
   - "已登录，进入应用" 按钮不检查实际登录状态
   - 误导用户，让未登录用户以为可以直接进入应用

4. **Layout 缺少认证状态显示** (`src/app/layout.tsx`)
   - 没有显示用户登录状态
   - 没有登出按钮
   - 导航栏不区分需要认证的页面

5. **语音识别服务不一致**
   - 代码使用 DashScope ASR（阿里云）
   - README 文档说使用 OpenAI Whisper
   - `.env.example` 缺少 `DASHSCOPE_API_KEY`

6. **错误提示不清晰**
   - 认证失败时显示 "语音识别失败"
   - 应该显示 "请先登录"

## 修复方案

### 方案 A: 最小修复（推荐，快速修复核心问题）

#### 1. 修复认证中间件

**文件**: `src/server/middleware/auth.ts`

```typescript
export async function requireAuth(c: Context) {
	const session = await getSession(c);

	if (!session?.user) {
		// 直接返回 401 响应，不要继续执行
		return c.json({ error: "Unauthorized" }, 401);
	}

	// 同步用户数据到 time_tracker schema
	try {
		const userId = session.user.id;
		const fallbackPhone = `virtual:${userId}`;
		const userName = session.user.name?.trim() || "User";
		const existingUser = await db.user.findUnique({
			where: { id: userId },
			select: { id: true },
		});

		if (!existingUser) {
			await db.user.create({
				data: {
					id: userId,
					name: userName,
					email: session.user.email ?? null,
					phoneNumber: fallbackPhone,
					phoneNumberVerified: false,
				},
			});
		} else {
			await db.user.update({
				where: { id: userId },
				data: {
					name: userName,
					email: session.user.email ?? null,
				},
			});
		}
	} catch (error) {
		console.error("Failed to sync auth user to time_tracker schema:", error);
		return c.json({ error: "用户数据同步失败，请重试" }, 500);
	}

	// 返回 session 对象
	return session;
}
```

**关键变化**: 保持原有逻辑，但确保返回类型一致

#### 2. 修复所有 API 路由的认证检查

**模式**: 将所有路由中的认证检查改为：

```typescript
// ❌ 错误的写法
const session = await requireAuth(c);
if (!session.user) {
	return session; // session 可能是 Response 对象
}

// ✅ 正确的写法
const sessionOrError = await requireAuth(c);
if (!sessionOrError.user) {
	return sessionOrError; // 明确这是一个 Response
}
const session = sessionOrError; // 现在可以安全使用
```

**或者更好的方式**（推荐）:

```typescript
const session = await requireAuth(c);
if ('status' in session) {
	// 这是一个 Response 对象（错误响应）
	return session;
}
// 现在 session 是真正的 Session 对象
const userId = session.user.id;
```

**需要修改的文件**:
- `src/server/routes/voice.ts` (1 处)
- `src/server/routes/time-blocks.ts` (4 处)
- `src/server/routes/reports.ts` (需要检查)

#### 3. 修复 Landing Page

**文件**: `src/app/page.tsx`

```typescript
"use client";

import Link from "next/link";
import { Card } from "@community/ui/ui/card";
import { Button } from "@community/ui/ui/button";
import { useSession } from "@/lib/auth-client";
import { Loader2 } from "lucide-react";

export default function LandingPage() {
	const { data: session, isPending } = useSession();

	return (
		<div className="max-w-4xl mx-auto py-8 space-y-8">
			<section className="text-center space-y-4">
				<h2 className="text-4xl font-bold tracking-tight">
					用语音快速记录你的一天
				</h2>
				<p className="text-lg text-muted-foreground max-w-2xl mx-auto">
					通过一句话记录时间段和活动，自动生成时间轴、空白段与每日复盘，
					帮助你持续优化时间分配。
				</p>
				<div className="flex items-center justify-center gap-4 pt-2">
					{isPending ? (
						<Button size="lg" disabled>
							<Loader2 className="w-4 h-4 mr-2 animate-spin" />
							加载中...
						</Button>
					) : session ? (
						<Link href="/app">
							<Button size="lg">进入应用</Button>
						</Link>
					) : (
						<Link href="/auth/login">
							<Button size="lg">手机号注册/登录</Button>
						</Link>
					)}
				</div>
			</section>

			{/* 功能介绍保持不变 */}
			<section className="grid gap-4 md:grid-cols-3">
				<Card className="p-6 space-y-2">
					<h3 className="font-semibold">1. 语音输入</h3>
					<p className="text-sm text-muted-foreground">
						直接说「下午两点到三点开会」，系统自动转写。
					</p>
				</Card>
				<Card className="p-6 space-y-2">
					<h3 className="font-semibold">2. 自动结构化</h3>
					<p className="text-sm text-muted-foreground">
						自动提取时间段、活动、分类和标签，减少手动录入。
					</p>
				</Card>
				<Card className="p-6 space-y-2">
					<h3 className="font-semibold">3. 每日复盘</h3>
					<p className="text-sm text-muted-foreground">
						查看时间轴、空白段和日报，发现效率提升机会。
					</p>
				</Card>
			</section>
		</div>
	);
}
```

**关键变化**:
- 改为 "use client" 组件
- 使用 `useSession()` 检查登录状态
- 根据登录状态显示不同按钮
- 移除误导性的 "已登录，进入应用" 按钮

#### 4. 改进 Layout 显示认证状态

**文件**: `src/app/layout.tsx`

```typescript
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { HeaderNav } from "@/components/header-nav";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
	title: "AI 语音时间记录",
	description: "通过语音快速记录时间分配，AI 自动生成时间轴和复盘洞察",
	manifest: "/manifest.json",
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="zh-CN">
			<body className={inter.className}>
				<div className="min-h-screen bg-background">
					<HeaderNav />
					<main className="container mx-auto px-4 py-8">
						{children}
					</main>
				</div>
			</body>
		</html>
	);
}
```

**新建文件**: `src/components/header-nav.tsx`

```typescript
"use client";

import Link from "next/link";
import { Button } from "@community/ui/ui/button";
import { useSession, signOut } from "@/lib/auth-client";
import { Loader2, LogOut } from "lucide-react";

export function HeaderNav() {
	const { data: session, isPending } = useSession();

	return (
		<header className="border-b">
			<div className="container mx-auto px-4 py-4 flex items-center justify-between">
				<Link href="/">
					<h1 className="text-2xl font-bold cursor-pointer">AI 语音时间记录</h1>
				</Link>
				<nav className="flex items-center gap-4">
					<Link href="/">
						<Button variant="ghost">介绍</Button>
					</Link>
					{session && (
						<>
							<Link href="/app">
								<Button variant="ghost">进入应用</Button>
							</Link>
							<Link href="/history">
								<Button variant="ghost">历史</Button>
							</Link>
						</>
					)}
					{isPending ? (
						<Button variant="outline" disabled>
							<Loader2 className="w-4 h-4 animate-spin" />
						</Button>
					) : session ? (
						<Button
							variant="outline"
							onClick={() => signOut()}
						>
							<LogOut className="w-4 h-4 mr-2" />
							登出
						</Button>
					) : (
						<Link href="/auth/login">
							<Button variant="outline">登录</Button>
						</Link>
					)}
				</nav>
			</div>
		</header>
	);
}
```

**关键变化**:
- 将 header 提取为独立的客户端组件
- 根据登录状态显示不同的导航链接
- 添加登出按钮
- 只在登录后显示 "进入应用" 和 "历史" 链接

#### 5. 改进错误提示

**文件**: `src/components/voice-recorder.tsx`

在 fetch 错误处理中添加：

```typescript
const response = await fetch("/api/voice/transcribe", {
	method: "POST",
	body: formData,
});

if (!response.ok) {
	if (response.status === 401) {
		alert("请先登录后再使用语音记录功能");
		window.location.href = "/auth/login";
		return;
	}
	throw new Error("Failed to transcribe audio");
}
```

#### 6. 更新环境变量文档

**文件**: `apps/timemark/.env.example`

添加：

```bash
# 语音识别服务（DashScope ASR）
DASHSCOPE_API_KEY=your-dashscope-api-key
DASHSCOPE_ASR_HTTP_URL=https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription
DASHSCOPE_ASR_MODEL=qwen3-asr-flash
DASHSCOPE_ASR_ENABLE_ITN=true
```

**文件**: `apps/timemark/README.md`

更新 "技术栈" 部分：

```markdown
- **AI**：
  - DashScope ASR (阿里云语音识别)
  - DeepSeek (时间解析和日报生成)
```

### 方案 B: 重构认证中间件（更彻底，但改动较大）

如果想要更彻底的修复，可以重构认证中间件使用 Hono 的中间件模式：

```typescript
// src/server/middleware/auth.ts
import { createMiddleware } from "hono/factory";

export const authMiddleware = createMiddleware(async (c, next) => {
	const session = await getSession(c);

	if (!session?.user) {
		return c.json({ error: "Unauthorized" }, 401);
	}

	// 同步用户数据...
	// ...

	// 将 session 存入 context
	c.set("session", session);
	c.set("userId", session.user.id);

	await next();
});

// 在路由中使用
export const voiceRouter = new Hono()
	.use(authMiddleware) // 应用中间件
	.post("/transcribe", async (c) => {
		const userId = c.get("userId"); // 从 context 获取
		// ...
	});
```

**优点**: 更符合 Hono 的设计模式，类型安全
**缺点**: 需要修改所有路由文件

## 实施建议

1. **优先级**: 先实施方案 A 的步骤 1-2（修复认证 bug），这是最关键的
2. **测试**: 每修复一个文件就测试一次，确保不引入新问题
3. **顺序**:
   - 步骤 1: 修复 auth middleware
   - 步骤 2: 修复所有 API 路由
   - 步骤 3: 修复 Landing Page
   - 步骤 4: 改进 Layout
   - 步骤 5: 改进错误提示
   - 步骤 6: 更新文档

## 测试清单

修复后需要测试的关键流程：

- [ ] 未登录访问 `/` - 应该显示 "手机号注册/登录" 按钮
- [ ] 未登录访问 `/app` - 应该重定向到 `/auth/login`
- [ ] 未登录调用 `/api/voice/transcribe` - 应该返回 401
- [ ] 登录流程 - 手机号 → 验证码 → 登录成功 → 跳转到 `/app`
- [ ] 已登录访问 `/` - 应该显示 "进入应用" 按钮
- [ ] 已登录访问 `/app` - 应该正常显示应用界面
- [ ] 语音录制 → 转写 → 解析 → 创建时间块 - 完整流程
- [ ] 查看时间轴和统计
- [ ] 生成日报
- [ ] 登出功能

## 预期结果

修复后，用户流程应该是：

1. **首次访问** → Landing Page（介绍项目）→ 点击 "手机号注册/登录"
2. **登录页面** → 输入手机号 → 获取验证码 → 验证 → 自动跳转到 `/app`
3. **应用页面** → 语音录制 → AI 转写和解析 → 创建时间块 → 显示时间轴
4. **查看统计** → 时间块统计、空白段检测
5. **生成日报** → AI 生成每日总结和建议
6. **登出** → 返回 Landing Page

所有 API 调用都应该正确处理认证，未登录时返回清晰的错误提示。
