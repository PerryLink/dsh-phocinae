# dsh-phocinae

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**A local, non-generative decision layer and pre-execution safety gate for DeepSeek Harness — powered by `phocinae-server` (`Phocinae-Largha-150M-v1`) with calibrated confidence.**

![dsh-phocinae registered in the DeepSeek Harness Web UI](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (aligned with `0.4.1-alpha.1` PTC default mode) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **5,487** (2026-10-08 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-10-08:2026-12-21/dsh-phocinae); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

## Overview

`dsh-phocinae` integrates a fast, local, non-generative decision layer into DeepSeek Harness (DSH), backed by the independent `phocinae-server` runtime and [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1) model. Instead of prompting a generative LLM for ad-hoc judgments, it produces structured yes/no, single-choice, or 2–10 rating outputs with calibrated confidence scores.

The plugin exposes agent-callable tools (`phocinae_ask` and `phocinae_gate`) and attaches an automatic `tools/pre-execute` gate that maps risk verdicts to `allow`, `ask`, or `deny` — escalating low-confidence calls and falling back to `ask` when the local server is unreachable.

## Quick Start

> **Important (`failMode: closed` default)**: This plugin requires a running local `phocinae-server` (`127.0.0.1:8155` by default). With default `gate.enabled: true` and `failMode: closed`, **if `phocinae-server` is not running yet, every tool call will time out and fall back to a manual confirmation prompt (`ask`)**. Set `gate.mode: off` while testing if you haven't started the server yet.

1. Start `phocinae-server` locally (listening on `http://127.0.0.1:8155/v1/systemone` by default) with `Phocinae-Largha-150M-v1`.
2. Install the plugin in your DeepSeek Harness workspace:

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. Confirm or override defaults in `cordis.patch.yml` (see [docs/configuration.md](docs/configuration.md) for full examples):

```yaml
plugins:
  perrylink-phocinae:
    endpoint: http://127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. After restarting your profile, run a quick read-only check in chat (for example: *"Use `phocinae_ask` to evaluate whether running a read-only `ls` command is destructive"*).

### Install from DSH Desktop Market

All PerryLink plugins can be browsed inside DSH Desktop Market via **Market → Sources → Add Source** using the PerryLink DSH catalog source (`catalog-source.json`). Installation still goes through npm identity verification and your confirmation.

## Core Capabilities

- **Batched structured judgments (`phocinae_ask`)**: Evaluates yes/no, single-choice, and 2–10 rating questions with calibrated confidence scores, plus optional `permuteChoice` to reduce option-order bias.
- **Automatic `tools/pre-execute` gate**: Screens tool calls before execution using `harm` mode by default (0.97 destructive recall) and maps outcomes to `allow`, `ask`, or `deny`.
- **Configurable gate modes & fail-closed default**: Supports `harm`, `tri-state`, `noul`, and `off`; under default `failMode: closed`, server timeouts or outages fall back to `ask` instead of silently allowing execution.
- **Confidence-based escalation**: Flags `escalate` whenever confidence falls below `escalateAt` (`0.6`) or `gate.minConfidence` (`0.45`).
- **Built-in audit trail**: Enables `gate.audit: true` by default to record verdicts, confidence scores, and applied rules for threshold tuning.

## How It Works

![dsh-phocinae decision and pre-execution gate flow](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **Intercept or invoke**: Either the agent calls `phocinae_ask` / `phocinae_gate` directly, or DSH triggers the `tools/pre-execute` hook ahead of a matching tool call.
2. **Local non-generative scoring**: Context truncated to `maxStateChars` (`4096`) is posted to the local loopback `phocinae-server` endpoint within `timeoutMs` (`3000` ms).
3. **Verdict mapping & audit**: Scores are mapped through `gate.mode`, `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), and `gate.riskyDecision` (`deny`) into `allow`, `ask`, `deny`, or `escalate`, then logged when auditing is enabled.

## Commands, Tools & UI

`dsh-phocinae` operates through two agent tools and one automatic lifecycle hook:

| Surface | Name | Purpose |
| --- | --- | --- |
| Agent tool | `phocinae_ask` | Run batched yes/no, single-choice, or 2–10 rating queries with calibrated confidence and escalation flags |
| Agent tool | `phocinae_gate` | Explicitly pre-screen a proposed action or tool call and inspect its risk verdict |
| Lifecycle hook | `tools/pre-execute` | Automatically evaluate tool calls matching `gate.tools` (default `['*']`) into `allow` / `ask` / `deny` |

See [docs/configuration.md](docs/configuration.md) for complete tool schemas and return payloads.

## Configuration

All settings are configured in `cordis.patch.yml`; see [docs/configuration.md](docs/configuration.md) for the full schema and defaults:

- **Endpoint & inference**: `endpoint` (`http://127.0.0.1:8155/v1/systemone`), `allowRemoteEndpoint` (`false`), `model` (`Phocinae-Largha-150M-v1`), `timeoutMs` (`3000`), `escalateAt` (`0.6`), `maxStateChars` (`4096`), `permuteChoice` (`false`).
- **Pre-execution gate (`gate.*`)**: `gate.enabled` (`true`), `gate.mode` (`harm`), `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), `gate.tools` (`['*']`), `gate.failMode` (`closed`), `gate.riskyDecision` (`deny`), `gate.audit` (`true`).

## Security Boundaries, Permissions & Known Limitations

- **Loopback enforced by default**: Requests are restricted to loopback addresses unless you explicitly set `allowRemoteEndpoint: true`.
- **Fail-closed safety**: When `phocinae-server` is unreachable or times out under default `gate.failMode: closed`, the gate returns `ask` rather than silently permitting tool execution.
- **Mode recall trade-offs**: Evaluated destructive-action recall is `0.97` in `harm` mode, `0.74` in `tri-state`, and `0.00` in `noul`; keep `gate.mode: harm` for production safety gating.
- **External runtime**: `phocinae-server` and `Phocinae-Largha-150M-v1` weights are maintained independently and are not bundled with the npm package.

## Compatibility

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`
- **Cordis ID**: `perrylink-phocinae`
- **Inference backend**: Local `phocinae-server` serving `/v1/systemone` with `Phocinae-Largha-150M-v1`

## Extensions & Advanced Usage

- **Scoped tool gating**: Narrow `gate.tools` from `['*']` to high-impact tools (shell, filesystem writes, external requests) to minimize latency on read-only calls.
- **Debiased multiple-choice scoring**: Enable `permuteChoice: true` on high-stakes single-choice evaluations to counter option-position bias.
- **Gradual rollout**: Start with `gate.riskyDecision: ask` while reviewing audit logs, then tighten to `deny` once false-positive rates match your tolerance.

## FAQ

**What happens if `phocinae-server` is down or slow?**
Calls time out after `timeoutMs` (3 seconds by default), and under default `gate.failMode: closed` the gate falls back to `ask` so you can confirm manually.

**Why does the gate default to `harm` instead of `tri-state` or `noul`?**
In evaluation, `harm` achieves `0.97` destructive-action recall compared to `0.74` for `tri-state` and `0.00` for `noul`, making it the strongest default safety mode.

**Can I run `phocinae-server` on a LAN GPU host?**
Yes. Set `allowRemoteEndpoint: true` and point `endpoint` to your trusted internal host in `cordis.patch.yml`.

## Ecosystem & Interoperability

`dsh-phocinae` is part of the PerryLink DeepSeek Harness plugin family and complements sandboxing, install auditing, and policy-ledger plugins for defense-in-depth. See [docs/family.md](docs/family.md) for the full PerryLink plugin catalog.

## Development & License

```bash
npm install
npm test
```

Licensed under the [Apache-2.0](LICENSE) License. The [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1) model is an independent project governed by its own upstream license.

<!-- automd:footer -->
