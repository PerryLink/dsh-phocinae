# Phocinae Local Decision Layer (dsh-phocinae)

> Let a local 150M non-generative decision model rule on every tool call before it runs—with calibrated confidence, zero cloud API calls, and zero generated tokens.

![dsh-phocinae plugin card in DeepSeek Harness](assets/dsh-phocinae-plugins-card-2026-12-13.png)

## What It Solves

Using a generative cloud LLM to screen tool calls adds latency, token cost, and variance. `dsh-phocinae` connects DeepSeek Harness to a local `phocinae-server` running `Phocinae-Largha-150M-v1`, mapping `tools/pre-execute` checks to `allow`, `ask`, or `deny` while exposing `phocinae_ask` and `phocinae_gate` tools.

## 30-Second Quick Start

1. Start `phocinae-server` locally (`127.0.0.1:8155/v1/systemone`) with `Phocinae-Largha-150M-v1`.
2. Install the plugin:

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. Keep default `gate.mode: harm` and `gate.failMode: closed` in `cordis.patch.yml` (or set `gate.mode: off` while testing without the server).

## Key Highlights

- **High-recall pre-execution gate**: Default `harm` mode achieves `0.97` destructive-action recall.
- **Fail-closed & calibrated escalation**: Server timeouts or low-confidence scores fall back to `ask` / `escalate` instead of silently permitting execution.
- **Loopback-only by default**: Context stays local unless `allowRemoteEndpoint: true` is explicitly enabled.

## Security & Compatibility

- **Declared capabilities**: `network:egress` (loopback-restricted by default), `tools:register`.
- **Compatibility**: DSH `>=0.4.0-rc.1 <0.5.0-0` · Node `^24.22.3 || >=26.13.1` · Apache-2.0.
