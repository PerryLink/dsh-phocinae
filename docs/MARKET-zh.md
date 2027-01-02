# Phocinae 本地决策层（dsh-phocinae）

> 在工具真正执行之前，让本机 150M 参数非生成式模型给每个调用一次带校准置信度的结构化裁决——不调云 API，不花生成 token。

![dsh-phocinae 在 DeepSeek Harness 中的插件卡片](assets/dsh-phocinae-plugins-card-2026-12-13.png)

## 解决什么问题

用云端大模型做工具调用风险审批延迟高、成本高且结果飘忽。`dsh-phocinae` 对接本地 `phocinae-server` 与轻量判别模型 `Phocinae-Largha-150M-v1`，在 `tools/pre-execute` 阶段直接给出确定性的 `allow` / `ask` / `deny` 裁决，并暴露 `phocinae_ask` 与 `phocinae_gate` 供代理主动调用。

## 30 秒上手

1. 本机启动 `phocinae-server`（默认 `127.0.0.1:8155/v1/systemone`）并加载 `Phocinae-Largha-150M-v1`。
2. 安装插件：

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. 在 `cordis.patch.yml` 中保持默认 `gate.mode: harm` 与 `gate.failMode: closed`（未启动本地服务时可临时设 `gate.mode: off`）。

## 核心亮点

- **高召回前置闸门**：默认 `harm` 模式对破坏性操作召回率达 `0.97`。
- **失败闭合与低置信度升级**：本地服务超时或置信度低于阈值时自动转人工确认（`ask` / `escalate`），不静默放行。
- **默认仅限回环**：除非显式开启 `allowRemoteEndpoint: true`，上下文数据不离开本机。

## 安全与兼容

- **声明能力**：`network:egress`（默认仅限 loopback）、`tools:register`。
- **兼容范围**：DSH `>=0.4.0-rc.1 <0.5.0-0` · Node `^24.22.3 || >=26.13.1` · Apache-2.0。
