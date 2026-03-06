# timemark

一个专注于语音时间记录和 AI 复盘的 Next.js 应用。

## 目录

- `apps/timemark`: 主应用（Next.js + Hono API + Prisma）
- `packages/lib-server`: timemark 复用的服务端能力（AI、短信、日志）
- `packages/ui`: timemark 使用的共享 UI 组件

## 开发

```bash
pnpm install
pnpm run dev
```

## 构建

```bash
pnpm run build
```

## 运行

```bash
pnpm run start
```
