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

### 录音文件识别（默认）
- 录音结束后上传完整音频到 `/api/voice/transcribe-audio`
- 服务端使用 OpenAI-compatible `audio.transcriptions` 接口
- 推荐配置：`OPENAI_ASR_MODEL=qwen-audio-asr`

### 实时 ASR（开发开关）
- 保留 Recorder.js + 阿里云实时识别链路
- 仅在 `NEXT_PUBLIC_VOICE_RECOGNITION_MODE=streaming` 时启用
- 默认关闭，避免用户等待实时转写

## 网络降级机制

当前默认流程：
1. 结束录音 -> `/api/voice/transcribe-audio` 转写
2. 转写成功 -> `/api/voice/submit` 后台解析并创建时间块
3. 前端显示“后台解析中”，自动轮询刷新
