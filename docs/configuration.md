# Configuration — dsh-phocinae

This document describes the configuration schema for `dsh-phocinae` (`perrylink-phocinae`).

## Profile Configuration (`cordis.patch.yml`)

```yaml
- insert:
    - id: perrylink-phocinae
      name: dsh-phocinae
      config:
        endpoint: http://127.0.0.1:8155/v1/systemone
        model: Phocinae-Largha-150M-v1
        timeoutMs: 3000
        escalateAt: 0.6
        maxStateChars: 4096
        permuteChoice: false
        gate:
          enabled: true
          mode: harm
          threshold: 0.8
          minConfidence: 0.45
          tools:
            - '*'
          failMode: closed
          riskyDecision: deny
          audit: true
```

## Parameters

| Key | Type | Default | Description |
|---|---|---|---|
| `endpoint` | `string` | `http://127.0.0.1:8155/v1/systemone` | Loopback URL for the local `phocinae-server`. Non-loopback URLs fail at load time unless `allowRemoteEndpoint: true` is explicitly set. |
| `model` | `string` | `Phocinae-Largha-150M-v1` | Decision model identifier served by `phocinae-server`. |
| `timeoutMs` | `number` | `3000` | Per-request timeout in milliseconds (CPU single-thread inference is ~1.5 s). |
| `escalateAt` | `number` | `0.6` | Confidence threshold below which an answer is marked `escalate: true`. |
| `maxStateChars` | `number` | `4096` | Maximum character length of rendered decision state sent to the local server. |
| `permuteChoice` | `boolean` | `false` | Enables 4x permutation-averaged scoring for choice questions. |
| `gate.enabled` | `boolean` | `true` | Enables automatic pre-execution screening on `tools/pre-execute`. |
| `gate.mode` | `string` | `harm` | Screening formulation: `harm` (harmless/risky/destructive, recommended), `tri-state` (allow/ask/deny), `noul`, or `off`. |
| `gate.threshold` | `number` | `0.8` | Positive risk probability threshold (used in `noul` mode). |
| `gate.minConfidence` | `number` | `0.45` | Minimum confidence required for an automatic `allow`; lower values escalate to `ask`. |
| `gate.tools` | `string[]` | `['*']` | Exact tool names or `*` wildcards screened by the gate. |
| `gate.failMode` | `string` | `closed` | `closed` escalates to human `ask` when the server is unreachable; `open` allows calls. |
| `gate.riskyDecision` | `string` | `deny` | Action taken on a confident risky verdict (`deny` or `ask`). |
| `gate.audit` | `boolean` | `true` | Logs every gate verdict through the host logger. |
