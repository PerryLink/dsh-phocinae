# dsh-phocinae

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**面向 DeepSeek Harness 的本地非生成式决策与工具执行前置闸门——由 `phocinae-server`（`Phocinae-Largha-150M-v1`）驱动，提供带置信度校准的快速判别与风险拦截。**

![dsh-phocinae 在 DeepSeek Harness 插件界面中的注册卡片](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（已适配 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**5,487**（2026-10-08 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-10-08:2026-12-21/dsh-phocinae)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

## 简介

`dsh-phocinae` 为 DeepSeek Harness（DSH）接入本地非生成式决策层，后端对接独立开源项目 `phocinae-server` 与轻量级判别模型 [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1)。与依赖大语言模型自由生成判断不同，它在本地直接给出结构化的是/否、单选或 2–10 分评分及校准后的置信度。

插件既向代理暴露主动决策工具（`phocinae_ask`、`phocinae_gate`），也在 `tools/pre-execute` 生命周期自动挂载风险闸门，将工具调用裁决映射为 `allow`、`ask` 或 `deny`，在低置信度或本地服务不可达时自动升级为人工确认，兼顾低延迟与防误操作。

## 快速上手

> **首次启用必读（`failMode: closed` 提示）**：本插件依赖本机已启动的 `phocinae-server`（默认 `127.0.0.1:8155`）。在默认 `gate.enabled: true` 且 `failMode: closed` 下，**若未先启动 `phocinae-server`，每次工具调用都会因超时降级为人工确认（`ask`）**；仅体验主动判别或尚未启动服务时，可先将 `gate.mode` 设为 `off`。

1. 先在本机启动 `phocinae-server`（默认监听 `http://127.0.0.1:8155/v1/systemone`）并加载 `Phocinae-Largha-150M-v1`。
2. 在 DeepSeek Harness 工作区中安装插件：

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. 在 `cordis.patch.yml` 中确认或覆盖默认端点与闸门模式（完整配置示例见 [docs/configuration.md](docs/configuration.md)）：

```yaml
plugins:
  perrylink-phocinae:
    endpoint: http://127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. 重启 profile 后，在会话中试跑首条验活指令（例如：“用 `phocinae_ask` 判别一条只读 `ls` 命令是否存在破坏性风险”）。


### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

- **批量结构化判别（`phocinae_ask`）**：支持一次性提交多条是/否判断、单选分类或 2–10 分量表评分，返回带校准置信度的确定性结果，并支持 `permuteChoice` 缓解选项位置偏置。
- **自动工具前置闸门（`tools/pre-execute`）**：在 DSH 执行工具前自动拦截评估，默认采用 `harm` 模式（破坏性操作召回率 0.97），按阈值映射为 `allow`、`ask` 或 `deny`。
- **可调风险策略与失败闭合**：支持 `harm`、`tri-state`、`noul` 与 `off` 四种闸门模式；在默认 `failMode: closed` 下，本地服务超时或不可达时自动降级为 `ask`，不静默放行。
- **低置信度自动升级**：当模型置信度低于 `escalateAt`（默认 `0.6`）或 `gate.minConfidence`（默认 `0.45`）时，自动标记 `escalate` 交由人类或上层策略复核。
- **内置审计日志**：默认开启 `gate.audit: true`，记录每次前置裁决的判定结果、置信度与触发规则，便于回溯与阈值调优。

## 工作原理

![dsh-phocinae 本地决策与前置闸门流程](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **拦截或主动调用**：代理可主动调用 `phocinae_ask` / `phocinae_gate`，或由 DSH 在工具执行前触发 `tools/pre-execute` 钩子。
2. **本地非生成式推理**：插件将裁剪至 `maxStateChars`（默认 `4096`）的上下文发送到本机 `phocinae-server`（默认仅允许 loopback 地址），在 `timeoutMs`（默认 `3000` ms）内返回结构化分布与置信度。
3. **阈值映射与审计**：根据 `gate.mode`、`gate.threshold`（默认 `0.8`）、`gate.minConfidence` 与 `gate.riskyDecision`（默认 `deny`）输出 `allow` / `ask` / `deny` 或 `escalate`，并写入审计记录。

## 命令、工具与界面

插件通过两个代理工具与一个自动生命周期钩子工作：

| 入口类型 | 名称 | 用途说明 |
| --- | --- | --- |
| 代理工具 | `phocinae_ask` | 批量执行是/否、单选与 2–10 分评分，返回校准置信度与是否需要 `escalate` |
| 代理工具 | `phocinae_gate` | 显式对候选动作或工具调用做风险预评估，返回裁决建议与分值 |
| 生命周期钩子 | `tools/pre-execute` | 自动拦截匹配 `gate.tools`（默认 `['*']`）的工具调用并执行 `allow` / `ask` / `deny` |

完整工具输入参数与返回字段见 [docs/configuration.md](docs/configuration.md)。

## 配置

所有配置项均通过 `cordis.patch.yml` 注入，完整字段、默认值与调优说明见 [docs/configuration.md](docs/configuration.md)：

- **连接与推理**：`endpoint`（默认 `http://127.0.0.1:8155/v1/systemone`）、`allowRemoteEndpoint`（默认 `false`）、`model`（默认 `Phocinae-Largha-150M-v1`）、`timeoutMs`（默认 `3000`）、`escalateAt`（默认 `0.6`）、`maxStateChars`（默认 `4096`）、`permuteChoice`（默认 `false`）。
- **前置闸门（`gate.*`）**：`gate.enabled`（默认 `true`）、`gate.mode`（默认 `harm`）、`gate.threshold`（默认 `0.8`）、`gate.minConfidence`（默认 `0.45`）、`gate.tools`（默认 `['*']`）、`gate.failMode`（默认 `closed`）、`gate.riskyDecision`（默认 `deny`）、`gate.audit`（默认 `true`）。

## 安全边界、权限与已知限制

- **默认仅限回环地址**：插件强制校验 `endpoint` 为本机 loopback 地址，除非显式设置 `allowRemoteEndpoint: true`，防止上下文数据意外外发。
- **失败闭合（Fail-Closed）**：在默认 `gate.failMode: closed` 下，`phocinae-server` 未启动或超时不会静默放行高危工具，而是退回 `ask` 由用户人工确认。
- **模式召回率差异**：实测破坏性操作召回率在 `harm` 模式下为 `0.97`，`tri-state` 模式下为 `0.74`，而 `noul` 模式为 `0.00`（不具备破坏性拦截能力）；生产安全闸门应保持默认 `harm` 模式。
- **独立外部依赖**：`phocinae-server` 与 `Phocinae-Largha-150M-v1` 模型权重为独立项目，不随 npm 包分发，需用户自行部署与维护。

## 兼容性

- **DeepSeek Harness**：`>=0.4.0-rc.1 <0.5.0-0`（已适配 `0.4.1-alpha.1` PTC 默认模式）
- **Node.js**：`^24.22.3 || >=26.13.1`
- **插件标识**：Cordis ID `perrylink-phocinae`
- **推理后端**：本地运行的 `phocinae-server`（兼容 `/v1/systemone` 接口与 `Phocinae-Largha-150M-v1` 模型）

## 扩展与进阶

- **按工具白名单精细控制**：将 `gate.tools` 从 `['*']` 收窄为高风险工具列表（如文件删除、Shell 执行、外部写操作），可进一步降低高频只读工具的延迟开销。
- **开启选项置换校验**：在关键单选分类任务中将 `permuteChoice` 设为 `true`，以交叉置换选项顺序来抵消位置偏置。
- **软拦截过渡**：初次上线时可将 `gate.riskyDecision` 临时设为 `ask` 观察审计日志，确认误报率达标后再切回默认 `deny`。

## FAQ

**`phocinae-server` 没启动时，DSH 会卡死或直接放行危险操作吗？**
不会。请求会在 `timeoutMs`（默认 3 秒）内超时，并在默认 `failMode: closed` 策略下转为 `ask`，由你在界面中手动决定是否执行。

**为什么默认闸门模式是 `harm` 而不是 `tri-state` 或 `noul`？**
基准测试中 `harm` 模式对破坏性操作的召回率达到 `0.97`，显著高于 `tri-state`（`0.74`）和 `noul`（`0.00`），最适合作为默认安全前置闸门。

**可以把 `phocinae-server` 部署在局域网 GPU 服务器上吗？**
可以。在 `cordis.patch.yml` 中显式设置 `allowRemoteEndpoint: true` 并将 `endpoint` 指向可信内网地址即可，请确保网络链路受控。

## 生态与互操作

`dsh-phocinae` 属于 PerryLink DeepSeek Harness 插件家族，可与安全沙箱、权限审计及策略账本类插件协同构建多层纵深防护。完整的 PerryLink 插件目录见 [docs/family.md](docs/family.md)。

## 开发与许可证

```bash
npm install
npm test
```

本项目基于 [Apache-2.0](LICENSE) 许可证开源；后端模型 [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1) 遵循其上游独立许可证。

<!-- automd:footer -->
<!-- /automd:footer -->
