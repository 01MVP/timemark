# ASR & LLM 配置指南

## LLM 配置

统一使用 `OPENAI_*` 环境变量，优先级：`AI_*` > `OPENAI_*` > `ARK_*`。

```env
OPENAI_API_KEY=sk-xxx
OPENAI_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
OPENAI_MODEL=qwen-flash
```

换豆包模型：
```env
OPENAI_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
OPENAI_MODEL=doubao-seed-2-0-mini-260215
```

## ASR 两种模式

### 流式 WebSocket（实时）
- 录音时每秒发一个 PCM chunk 到 `/api/voice/transcribe-chunk`
- 使用火山引擎 BigASR WebSocket API
- 需配置：`VOLCENGINE_APP_ID` / `VOLCENGINE_ACCESS_TOKEN`

### 批量 HTTP（fallback）
- 录音结束后发完整音频到 `/api/voice/transcribe-audio`
- 使用 DashScope / OpenAI-compatible ASR
- 需配置：`OPENAI_ASR_MODEL`

## 网络降级机制

录音结束时：
1. 等待流式识别队列完成（最多 12s）
2. 若 `liveTranscript` 有内容 → 直接调用 `/api/voice/parse-text`（跳过批量 ASR）
3. 若 `liveTranscript` 为空（流式全部失败）→ 显示 toast "实时识别失败，正在重新识别…"，调用 `/api/voice/transcribe-audio` 批量识别
