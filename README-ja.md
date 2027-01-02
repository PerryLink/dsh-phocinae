# dsh-phocinae

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**DeepSeek Harness 向けのローカル非生成型意思決定レイヤーおよび実行前安全ゲート — `phocinae-server`（`Phocinae-Largha-150M-v1`）と較正済み信頼度で高速判定します。**

![DeepSeek Harness Web UI に登録された dsh-phocinae](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

DSH `>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC デフォルト対応） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`

> npm 累計ダウンロード数：**5,487**（2026-10-08〜2026-12-21、CI・ミラー・ボット含む）

## 概要

`dsh-phocinae` は独立したローカル推論サーバー `phocinae-server` と軽量判別モデル `Phocinae-Largha-150M-v1` を DeepSeek Harness（DSH）に統合します。生成 LLM を使わず、はい/いいえ、単一選択、または 2–10 段階評価を較正済み信頼度付きで返します。

エージェント向けツール（`phocinae_ask`、`phocinae_gate`）に加え、`tools/pre-execute` フックでツール呼び出しを自動的に `allow`、`ask`、`deny` に分類し、低信頼度やサーバー未応答時は人間確認へフォールバックします。

## クイックスタート

> **重要（`failMode: closed` デフォルト）**：本プラグインはローカル起動済みの `phocinae-server`（既定 `127.0.0.1:8155`）を必要とします。既定の `gate.enabled: true`・`failMode: closed` では、**サーバー未起動だと全ツール呼び出しがタイムアウト後に `ask` 確認へフォールバックします**。試用時は `gate.mode: off` に設定できます。

1. ローカルで `phocinae-server`（既定 `127.0.0.1:8155/v1/systemone`）を `Phocinae-Largha-150M-v1` で起動します。
2. DeepSeek Harness ワークスペースにインストールします。

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. `cordis.patch.yml` で既定値を確認・上書きします（詳細は [docs/configuration.md](docs/configuration.md)）：

```yaml
plugins:
  perrylink-phocinae:
    endpoint: 127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. プロファイル再起動後、`phocinae_ask` で読み取り専用コマンドの安全性を確認します。

### DSH Desktop マーケットからインストール

すべての PerryLink プラグインは DSH Desktop マーケットの **Market → Sources → Add Source** から `catalog-source.json` を追加して閲覧・導入できます。

## 主な機能

- **一括構造化判定（`phocinae_ask`）**：はい/いいえ、単一選択、2–10 段階評価を較正済み信頼度付きで実行し、`permuteChoice` で選択肢順序バイアスを軽減します。
- **自動 `tools/pre-execute` ゲート**：既定の `harm` モード（破壊的操作リコール 0.97）で実行前審査を行い、`allow`、`ask`、`deny` を返します。
- **柔軟なモードとフェイルクローズ**：`harm`、`tri-state`、`noul`、`off` に対応し、`failMode: closed` では障害時も静かに許可しません。
- **信頼度エスカレーション**：`escalateAt`（既定 `0.6`）または `gate.minConfidence`（既定 `0.45`）未満で `escalate` を付与します。
- **監査ログ内蔵**：既定で `gate.audit: true` により判定・信頼度・適用ルールを記録します。

## 仕組み

![dsh-phocinae の意思決定・事前ゲートフロー](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **インターセプトまたは明示呼び出し**：`phocinae_ask` / `phocinae_gate` 呼び出し、または `tools/pre-execute` 発火。
2. **ローカル非生成推論**：`maxStateChars`（`4096`）に収めた文脈を `timeoutMs`（`3000` ms）以内に `phocinae-server` へ送信。
3. **判定マッピングと監査**：`gate.mode`、`gate.threshold`（`0.8`）、`gate.minConfidence`、`gate.riskyDecision`（`deny`）に基づき判定し記録します。

## コマンド・ツール・UI

2 つのエージェントツールと 1 つのライフサイクルフックを提供します。

| 種別 | 名称 | 用途 |
| --- | --- | --- |
| エージェントツール | `phocinae_ask` | はい/いいえ、単一選択、2–10 段階評価を信頼度付きで一括判定 |
| エージェントツール | `phocinae_gate` | 候補アクションやツール呼び出しのリスクを明示的に事前審査 |
| ライフサイクルフック | `tools/pre-execute` | `gate.tools`（既定 `['*']`）一致ツールを自動で `allow` / `ask` / `deny` 判定 |

詳細は [docs/configuration.md](docs/configuration.md) を参照してください。

## 設定

すべての設定は `cordis.patch.yml` で指定します（[docs/configuration.md](docs/configuration.md) 参照）：

- **接続・推論**：`endpoint`（`127.0.0.1:8155/v1/systemone`）、`allowRemoteEndpoint`（`false`）、`model`（`Phocinae-Largha-150M-v1`）、`timeoutMs`（`3000`）、`escalateAt`（`0.6`）、`maxStateChars`（`4096`）、`permuteChoice`（`false`）。
- **事前ゲート（`gate.*`）**：`gate.enabled`（`true`）、`gate.mode`（`harm`）、`gate.threshold`（`0.8`）、`gate.minConfidence`（`0.45`）、`gate.tools`（`['*']`）、`gate.failMode`（`closed`）、`gate.riskyDecision`（`deny`）、`gate.audit`（`true`）。

## セキュリティ境界・権限・既知の制限

- **既定でループバック限定**：`allowRemoteEndpoint: true` を明示しない限りローカル通信のみ許可します。
- **フェイルクローズ**：既定の `gate.failMode: closed` により、サーバー停止時は `ask` へフォールバックします。
- **モード別リコール差**：破壊的操作リコールは `harm` で `0.97`、`tri-state` で `0.74`、`noul` で `0.00` です。本番では `harm` を維持してください。
- **外部ランタイム**：`phocinae-server` と `Phocinae-Largha-150M-v1` の重みは npm パッケージに含まれません。

## 互換性

- **DeepSeek Harness**：`>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC 対応）
- **Node.js**：`^24.22.3 || >=26.13.1`
- **Cordis ID**：`perrylink-phocinae`
- **推論バックエンド**：ローカル `phocinae-server`（`/v1/systemone`、`Phocinae-Largha-150M-v1`）

## 拡張と応用

- **対象ツール限定**：`gate.tools` を高リスクツールに絞り、読み取り系の遅延を削減できます。
- **順序バイアス対策**：重要な単一選択では `permuteChoice: true` を有効化します。
- **段階的導入**：まず `gate.riskyDecision: ask` で監査ログを確認し、安定後に `deny` へ切り替えます。

## FAQ

**`phocinae-server` が停止しているとどうなりますか？**
`timeoutMs`（既定 3 秒）でタイムアウトし、`failMode: closed` により `ask` の手動確認へフォールバックします。

**なぜ既定モードが `harm` なのですか？**
評価で `harm` は `0.97` のリコールを達成し、`tri-state`（`0.74`）や `noul`（`0.00`）を大きく上回るためです。

**LAN 内の GPU サーバーで動かせますか？**
はい。`cordis.patch.yml` で `allowRemoteEndpoint: true` を設定し信頼済み内部ホストを指定してください。

## エコシステムと相互運用

`dsh-phocinae` は PerryLink DeepSeek Harness プラグイン群の一部です。全体一覧は [docs/family.md](docs/family.md) を参照してください。

## 開発とライセンス

```bash
npm install
npm test
```

[Apache-2.0](LICENSE) ライセンスで提供されます。`Phocinae-Largha-150M-v1` モデルは上流の独自ライセンスに従います。
