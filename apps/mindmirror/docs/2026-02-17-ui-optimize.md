╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 时刻 App UI 优化 + 代码清理

 Context

 UI 重构已完成，Thread 设计系统已上线。用户反馈了几个体验问题：录音需要点两次、日报在首页和洞察页重复出现、卡片内容太长缺少简短标题、录音面板显示调
 试用的音频播放器。同时旧代码（老路由、prototype HTML、console.log）需要清理。

 ---
 Step 1: 数据库 + AI — 给 TimeBlock 加 title 字段

 为卡片提供简短标题（~10字），AI 录音解析时自动生成。

 修改文件：
 - prisma/schema.prisma — TimeBlock model 加 title String? @db.VarChar(20)
 - src/types/index.ts — TimeBlock interface 加 title: string | null，TranscriptionResult.parsed 加 title?: string
 - src/server/lib/time-parser.ts — Zod schema 加 title 字段，AI prompt 要求生成简短标题（最多10字），ParsedTimeBlock 接口加 title，toRangeBlock
 传递 title
 - src/server/routes/time-blocks.ts — CreateTimeBlockSchema 和 UpdateTimeBlockSchema 加 title，buildCreatePayload 传递 title
 - src/hooks/use-time-blocks.ts — createTimeBlocksBatch 和 createTimeBlock 参数类型加 title?: string
 - src/app/(thread)/thread/page.tsx — handleTranscript 传递 block.title

 运行： pnpm db:generate && pnpm db:push

 ---
 Step 2: 一键录音 — 点击即开始

 当前：点录音按钮 → 打开面板 → 再点麦克风按钮。改为一键直接开始录音。

 修改文件：
 - src/components/thread/thread-ui-context.tsx — 加 onRecorderOpenedRef: MutableRefObject<(() => void) | null>，openRecorder 和 toggleRecorder
 在打开后通过 requestAnimationFrame 调用回调
 - src/app/(thread)/thread/page.tsx — 注册 onRecorderOpenedRef 回调，自动调用 voiceRecorderRef.current?.startRecording()

 注意：handleFillGap 已有自己的 setTimeout + startRecording(gap) 逻辑，保持不变。

 ---
 Step 3: 移除录音面板的音频播放器

 录音完成后不再显示 <audio> 控件和播放/下载按钮（调试感太强）。音频改为在卡片详情中查看。

 修改文件：
 - src/components/voice-recorder.tsx — 删除 audioBlob state、audioRef ref、playAudio/downloadAudio 函数、底部音频播放 JSX 块（lines 406-444）。保留
  mediaBlobUrl 和 clearBlobUrl（toggleRecording 中仍需要）。同时删除 console.log debug 语句（lines 163, 181）。

 ---
 Step 4: 卡片标题 + 内容截断

 修改文件：
 - src/components/thread/thread-timeline.tsx:
   - 卡片标题改为 block.title || block.activity.slice(0, 10)，字号缩小到 text-base/text-lg
   - 如果有 title，显示 activity 作为副标题（一行）
   - transcript 用 line-clamp-2 截断到两行
   - Props 加 onView: (block: TimeBlock) => void，卡片内容区可点击触发详情
   - 编辑/删除按钮保持在卡片右上角不变

 ---
 Step 5: 移除首页重复的日报

 首页和洞察页都显示了 AI 日报，去掉首页的（洞察页已有 Thread 风格的版本）。

 修改文件：
 - src/app/(thread)/thread/page.tsx — 删除 DailyReport 组件引用、useDailyReport hook 调用、对应的 JSX 块（lines 295-304）

 ---
 Step 6: 卡片详情弹窗

 点击时间线卡片，弹窗显示完整信息：标题、活动描述、完整语音记录、音频播放（如有）、分类标签、编辑/删除按钮。

 新建文件：
 - src/components/thread/time-block-detail-dialog.tsx — 使用 shadcn Dialog，Thread 风格

 修改文件：
 - src/app/(thread)/thread/page.tsx — 加 viewingBlock state，传 onView 给 ThreadTimeline，渲染 TimeBlockDetailDialog

 ---
 Step 7: 清理旧代码

 删除文件：
 - src/components/header-nav.tsx — 零引用
 - src/components/timeline-view.tsx — 仅被旧路由引用
 - src/components/daily-report.tsx — Step 5 移除后变为死代码
 - src/app/app/page.tsx — 被 (thread) 替代
 - src/app/history/page.tsx — 旧路由
 - src/app/statistics/page.tsx — 被 thread/stats 替代
 - src/app/settings/page.tsx — 被 thread/settings 替代
 - src/app/reports/weekly/page.tsx — 旧路由
 - src/app/reports/monthly/page.tsx — 旧路由
 - prototype/ 整个目录（8个 HTML 参考文件）
 - docs/ui-refactor-plan.md — 重构已完成

 清理 console.log：
 - src/server/routes/voice.ts — 移除 [Voice API] debug logs
 - src/server/lib/time-parser.ts — 移除 [Time Parser] debug logs（保留 console.warn/error）
 - src/server/lib/speech.ts — 移除无条件的 console.log

 ---
 验证

 1. pnpm db:generate && pnpm db:push — 数据库迁移成功
 2. pnpm type-check — 类型检查通过
 3. pnpm build — 构建通过
 4. 手动测试：点击录音按钮 → 一键开始录音 → 停止 → AI 生成带 title 的时间块
 5. 时间线卡片显示简短标题 + 截断内容，点击弹出详情
 6. 洞察页只有一处 AI 日报，首页无重复
 7. 录音面板无音频播放器
 8. 旧路由 /app、/statistics、/settings 等返回 404
╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
