# dsh-phocinae 截图与视觉素材分镜脚本

## 现有素材核对

- `docs/assets/dsh-phocinae-plugins-card-2026-12-13.png`：DSH 插件界面注册卡片实景截图（保留）。
- `docs/assets/dsh-phocinae-flow-v5-light.svg` / `dsh-phocinae-flow-v5-dark.svg`：本地决策与前置闸门流程图（保留）。
- `docs/assets/dsh-phocinae-hero-{zh,en}-{light,dark}.webp` 与 `dsh-phocinae-evidence-{zh,en}-{light,dark}.webp`、演示 GIF（均保留）。

## 推荐补拍分镜（1440×900，脱敏实景）

1. **分镜 1 — 前置闸门拦截高危操作（主图）**
   - 画面：DSH Web UI 触发破坏性 Shell 命令时，`tools/pre-execute` 弹出 `harm` 模式裁决卡片，展示置信度、`deny` / `ask` 状态与耗时（ms）。
2. **分镜 2 — `phocinae_ask` 批量结构化判别**
   - 画面：会话中调用 `phocinae_ask` 对多条候选操作做是/否与 2–10 分评分，清晰呈现校准置信度与 `escalate` 标记。
3. **分镜 3 — `failMode: closed` 安全降级提示**
   - 画面：本地 `phocinae-server` 未启动时，闸门在 `timeoutMs` 后自动退回人工 `ask` 确认而非静默放行。
