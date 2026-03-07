# Codex Autopilot（launchd 本机定时）

这个方案会在本机创建一个 `launchd` 任务：

- 安装后约 `2` 小时触发第一次深度分析/优化（bootstrap）
- 之后每 `1` 小时触发一次常规分析/优化（hourly）
- 每次运行都会调用 `codex exec`，并把结果记录到日志

## 1) 安装并启动

在仓库根目录执行：

```bash
bash scripts/codex-autopilot/install-launchd.sh
```

默认配置：

- LaunchAgent Label: `com.timemark.codex-autopilot`
- 运行间隔: `3600` 秒（1 小时）
- 首次延迟: `7200` 秒（约 2 小时）
- 状态与日志目录: `~/.codex-autopilot/timemark`
- 自动优化分支（worktree 内）: `codex-autopilot`

## 2) 运行位置与产物

- 自动任务在独立 worktree 中运行：
  - `~/.codex-autopilot/timemark/worktree`
- 每次运行会产出：
  - `~/.codex-autopilot/timemark/runs/<timestamp>-<mode>/codex.log`
  - `~/.codex-autopilot/timemark/runs/<timestamp>-<mode>/final-message.md`
  - `~/.codex-autopilot/timemark/runs/<timestamp>-<mode>/validation.log`（如果有）
- 全局运行日志：
  - `~/.codex-autopilot/timemark/logs/runner.log`
  - `~/.codex-autopilot/timemark/logs/launchd.stdout.log`
  - `~/.codex-autopilot/timemark/logs/launchd.stderr.log`

## 3) 查看状态

```bash
launchctl print gui/$(id -u)/com.timemark.codex-autopilot
```

## 4) 立即手动触发一轮

```bash
launchctl kickstart -k gui/$(id -u)/com.timemark.codex-autopilot
```

## 5) 如何关闭（停用）

仅停用定时任务（保留日志和数据）：

```bash
bash scripts/codex-autopilot/uninstall-launchd.sh
```

彻底移除（停用 + 删除运行数据和 worktree）：

```bash
bash scripts/codex-autopilot/uninstall-launchd.sh --purge
```

## 6) 可选环境变量

安装时可覆盖默认值：

- `AUTOPILOT_BASE_BRANCH`：默认使用当前分支
- `AUTOPILOT_BRANCH`：默认 `codex-autopilot`
- `AUTOPILOT_START_INTERVAL_SECONDS`：默认 `3600`
- `AUTOPILOT_FIRST_DELAY_SECONDS`：默认 `7200`
- `AUTOPILOT_AUTO_PUSH`：默认 `0`（仅本地提交，不自动 push）

示例：

```bash
AUTOPILOT_BASE_BRANCH=main AUTOPILOT_AUTO_PUSH=1 bash scripts/codex-autopilot/install-launchd.sh
```
