# dsh-phocinae

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**面向 DeepSeek Harness 的本地非生成式決策與工具執行前置閘門——由 `phocinae-server`（`Phocinae-Largha-150M-v1`）驅動，提供帶置信度校準的快速判別與風險攔截。**

![dsh-phocinae 在 DeepSeek Harness 外掛介面中的註冊卡片](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

DSH `>=0.4.0-rc.1 <0.5.0-0`（已適配 `0.4.1-alpha.1` PTC 預設模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`

> npm 累計下載量：**5,487**（2026-10-08 至 2026-12-21；npm 官方口徑，含 CI/鏡像/爬蟲）

## 簡介

`dsh-phocinae` 為 DeepSeek Harness（DSH）接入本地非生成式決策層，後端對接獨立開源專案 `phocinae-server` 與輕量級判別模型 `Phocinae-Largha-150M-v1`。與依賴大型語言模型自由生成判斷不同，它在本地直接給出結構化的是/否、單選或 2–10 分評分與校準後的置信度。

外掛既向代理暴露主動決策工具（`phocinae_ask`、`phocinae_gate`），也在 `tools/pre-execute` 生命週期自動掛載風險閘門，將工具呼叫裁決映射為 `allow`、`ask` 或 `deny`，在低置信度或本地服務不可達時自動升級為人工確認。

## 快速上手

> **首次啟用必讀（`failMode: closed` 提示）**：本外掛依賴本機已啟動的 `phocinae-server`（預設 `127.0.0.1:8155`）。在預設 `gate.enabled: true` 且 `failMode: closed` 下，**若未先啟動 `phocinae-server`，每次工具呼叫都會因逾時降級為人工確認（`ask`）**；僅體驗主動判別時可先將 `gate.mode` 設為 `off`。

1. 先在本機啟動 `phocinae-server`（預設監聽 `127.0.0.1:8155/v1/systemone`）並載入 `Phocinae-Largha-150M-v1`。
2. 在 DeepSeek Harness 工作區安裝外掛：

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. 在 `cordis.patch.yml` 中確認或覆寫預設端點與閘門模式（完整範例見 [docs/configuration.md](docs/configuration.md)）：

```yaml
plugins:
  perrylink-phocinae:
    endpoint: 127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. 重新啟動 profile 後，在對話中試跑只讀驗活（例如用 `phocinae_ask` 判別 `ls` 指令是否存在破壞性風險）。

### 從 DSH Desktop 市場安裝

所有 PerryLink 外掛均可在 DSH Desktop 內建市場中透過 **市場 → 來源 → 新增來源** 匯入 PerryLink 目錄（`catalog-source.json`）後瀏覽與安裝。

## 核心能力

- **批次結構化判別（`phocinae_ask`）**：支援一次提交多筆是/否、單選分類或 2–10 分量表評分，回傳校準置信度，並支援 `permuteChoice` 緩解位置偏置。
- **自動工具前置閘門（`tools/pre-execute`）**：預設採用 `harm` 模式（破壞性操作召回率 0.97），按閾值映射為 `allow`、`ask` 或 `deny`。
- **可調風險策略與失敗閉合**：支援 `harm`、`tri-state`、`noul` 與 `off` 四種模式；預設 `failMode: closed` 在逾時或不可達時自動降級為 `ask`。
- **低置信度自動升級**：當置信度低於 `escalateAt`（預設 `0.6`）或 `gate.minConfidence`（預設 `0.45`）時自動標記 `escalate`。
- **內建稽核日誌**：預設開啟 `gate.audit: true`，記錄每次裁決結果、置信度與規則。

## 工作原理

![dsh-phocinae 本地決策與前置閘門流程](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **攔截或主動呼叫**：代理主動呼叫 `phocinae_ask` / `phocinae_gate`，或由 DSH 在工具執行前觸發 `tools/pre-execute`。
2. **本地非生成式推論**：將裁剪至 `maxStateChars`（預設 `4096`）的上下文送至本機 `phocinae-server`，在 `timeoutMs`（預設 `3000` ms）內回傳分佈與置信度。
3. **閾值映射與稽核**：依 `gate.mode`、`gate.threshold`（預設 `0.8`）、`gate.minConfidence` 與 `gate.riskyDecision`（預設 `deny`）輸出裁決並記錄稽核。

## 命令、工具與介面

外掛透過兩個代理工具與一個生命週期鉤子運作：

| 入口類型 | 名稱 | 用途說明 |
| --- | --- | --- |
| 代理工具 | `phocinae_ask` | 批次執行是/否、單選與 2–10 分評分，回傳校準置信度與 `escalate` 旗標 |
| 代理工具 | `phocinae_gate` | 顯式對候選動作或工具呼叫做風險預評估 |
| 生命週期鉤子 | `tools/pre-execute` | 自動攔截符合 `gate.tools`（預設 `['*']`）的工具呼叫並輸出 `allow` / `ask` / `deny` |

完整參數見 [docs/configuration.md](docs/configuration.md)。

## 配置

所有設定透過 `cordis.patch.yml` 注入，詳見 [docs/configuration.md](docs/configuration.md)：

- **連線與推論**：`endpoint`（預設 `127.0.0.1:8155/v1/systemone`）、`allowRemoteEndpoint`（預設 `false`）、`model`（預設 `Phocinae-Largha-150M-v1`）、`timeoutMs`（預設 `3000`）、`escalateAt`（預設 `0.6`）、`maxStateChars`（預設 `4096`）、`permuteChoice`（預設 `false`）。
- **前置閘門（`gate.*`）**：`gate.enabled`（預設 `true`）、`gate.mode`（預設 `harm`）、`gate.threshold`（預設 `0.8`）、`gate.minConfidence`（預設 `0.45`）、`gate.tools`（預設 `['*']`）、`gate.failMode`（預設 `closed`）、`gate.riskyDecision`（預設 `deny`）、`gate.audit`（預設 `true`）。

## 安全邊界、權限與已知限制

- **預設僅限迴環位址**：除非顯式設定 `allowRemoteEndpoint: true`，否則僅允許本機 loopback 端點。
- **失敗閉合（Fail-Closed）**：在預設 `gate.failMode: closed` 下，服務逾時或不可達時改為 `ask`，絕不靜默放行。
- **模式召回率差異**：實測破壞性操作召回率在 `harm` 下為 `0.97`，`tri-state` 為 `0.74`，`noul` 為 `0.00`；生產環境應保持預設 `harm`。
- **獨立外部依賴**：`phocinae-server` 與 `Phocinae-Largha-150M-v1` 權重不隨 npm 套件分發。

## 相容性

- **DeepSeek Harness**：`>=0.4.0-rc.1 <0.5.0-0`（已適配 `0.4.1-alpha.1` PTC 預設模式）
- **Node.js**：`^24.22.3 || >=26.13.1`
- **外掛識別**：Cordis ID `perrylink-phocinae`
- **推論後端**：本機運行的 `phocinae-server`（`/v1/systemone` 與 `Phocinae-Largha-150M-v1`）

## 擴展與進階

- **精細工具白名單**：收窄 `gate.tools` 僅覆蓋高風險工具，可降低只讀工具延遲。
- **選項置換校驗**：在關鍵分類任務啟用 `permuteChoice: true` 抵消位置偏置。
- **軟攔截過渡**：初期可暫時設 `gate.riskyDecision: ask` 觀察稽核日誌，再切回 `deny`。

## FAQ

**`phocinae-server` 未啟動時會卡死或放行危險操作嗎？**
不會。請求會在 `timeoutMs`（預設 3 秒）後逾時，並在 `failMode: closed` 下退回 `ask` 由人工確認。

**為何預設閘門模式是 `harm`？**
基準測試中 `harm` 召回率達 `0.97`，遠高於 `tri-state`（`0.74`）與 `noul`（`0.00`）。

**可以把 `phocinae-server` 部署在區域網路 GPU 伺服器上嗎？**
可以。於 `cordis.patch.yml` 設定 `allowRemoteEndpoint: true` 並指向受信任內網端點即可。

## 生態與互操作

`dsh-phocinae` 屬於 PerryLink DeepSeek Harness 外掛家族，完整目錄見 [docs/family.md](docs/family.md)。

## 開發與授權條款

```bash
npm install
npm test
```

本專案採用 [Apache-2.0](LICENSE) 授權；後端模型 `Phocinae-Largha-150M-v1` 遵循其上游獨立授權。
