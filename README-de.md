# dsh-phocinae

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**Lokale, nicht-generative Entscheidungsschicht und Pre-Execution-Sicherheitsgate für DeepSeek Harness — betrieben von `phocinae-server` (`Phocinae-Largha-150M-v1`) mit kalibrierter Konfidenz.**

![dsh-phocinae in der DeepSeek Harness Web UI registriert](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

DSH `>=0.4.0-rc.1 <0.5.0-0` (kompatibel mit `0.4.1-alpha.1` PTC) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`

> Kumulierte npm-Downloads: **5,487** (2026-10-08 bis 2026-12-21; Rohzählung inkl. CI/Mirrors/Bots)

## Überblick

`dsh-phocinae` bindet eine schnelle, lokale, nicht-generative Entscheidungsschicht auf Basis von `phocinae-server` und `Phocinae-Largha-150M-v1` in DeepSeek Harness (DSH) ein. Statt ein generatives LLM abzufragen, liefert es strukturierte Ja/Nein-, Einfachauswahl- oder 2–10-Bewertungen mit kalibrierter Konfidenz.

Das Plugin stellt die Agent-Tools `phocinae_ask` und `phocinae_gate` bereit und schaltet ein automatisches `tools/pre-execute`-Gate vor Tool-Aufrufe, das Urteile auf `allow`, `ask` oder `deny` abbildet.

## Schnellstart

> **Wichtig (`failMode: closed` Standard)**: Ein lokal laufender `phocinae-server` (`127.0.0.1:8155`) ist erforderlich. Bei `gate.enabled: true` und `failMode: closed` **führt ein nicht gestarteter Server dazu, dass jeder Tool-Aufruf nach Timeout auf `ask` zurückfällt**. Für Tests ohne Server kann `gate.mode: off` gesetzt werden.

1. Starten Sie `phocinae-server` lokal (`127.0.0.1:8155/v1/systemone`) mit `Phocinae-Largha-150M-v1`.
2. Installieren Sie das Plugin im DeepSeek-Harness-Profil:

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. Prüfen oder überschreiben Sie Optionen in `cordis.patch.yml` (Details in [docs/configuration.md](docs/configuration.md)):

```yaml
plugins:
  perrylink-phocinae:
    endpoint: 127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. Starten Sie das Profil neu und testen Sie `phocinae_ask` mit einem reinen Lesebefehl.

### Installation über DSH Desktop Market

Alle PerryLink-Plugins lassen sich im DSH Desktop Market unter **Market → Sources → Add Source** über `catalog-source.json` durchsuchen und installieren.

## Kernfunktionen

- **Strukturierte Batch-Urteile (`phocinae_ask`)**: Bewertet Ja/Nein-, Einfachauswahl- und 2–10-Skalen mit kalibrierter Konfidenz sowie optionalem `permuteChoice`.
- **Automatisches `tools/pre-execute`-Gate**: Prüft Tool-Aufrufe standardmäßig im `harm`-Modus (0.97 Recall bei destruktiven Aktionen) auf `allow`, `ask` oder `deny`.
- **Konfigurierbare Modi & Fail-Closed**: Unterstützt `harm`, `tri-state`, `noul` und `off`; unter `failMode: closed` fallen Timeouts sicher auf `ask` zurück.
- **Konfidenz-Eskalation**: Markiert `escalate` unterhalb von `escalateAt` (`0.6`) oder `gate.minConfidence` (`0.45`).
- **Integriertes Audit-Log**: Mit `gate.audit: true` werden Urteile, Konfidenz und Regeln protokolliert.

## Funktionsweise

![dsh-phocinae Entscheidungs- und Pre-Execution-Gate-Ablauf](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **Abfangen oder aufrufen**: Agent ruft `phocinae_ask` / `phocinae_gate` auf oder DSH löst `tools/pre-execute` aus.
2. **Lokale nicht-generative Inferenz**: Kontext (max. `maxStateChars`: `4096`) wird innerhalb von `timeoutMs` (`3000` ms) an `phocinae-server` gesendet.
3. **Urteil & Audit**: Mapping via `gate.mode`, `gate.threshold` (`0.8`), `gate.minConfidence` und `gate.riskyDecision` (`deny`) samt Protokollierung.

## Befehle, Tools und Oberfläche

Zwei Agent-Tools und ein Lifecycle-Hook bilden die Schnittstelle:

| Bereich | Name | Zweck |
| --- | --- | --- |
| Agent-Tool | `phocinae_ask` | Batch-Abfragen für Ja/Nein, Einfachauswahl und 2–10-Bewertungen mit Konfidenz |
| Agent-Tool | `phocinae_gate` | Explizite Risikoprüfung einer geplanten Aktion oder eines Tool-Aufrufs |
| Lifecycle-Hook | `tools/pre-execute` | Automatische Prüfung aller Tools in `gate.tools` (`['*']`) auf `allow` / `ask` / `deny` |

Vollständige Schemata stehen in [docs/configuration.md](docs/configuration.md).

## Konfiguration

Alle Optionen werden in `cordis.patch.yml` konfiguriert (siehe [docs/configuration.md](docs/configuration.md)):

- **Endpunkt & Inferenz**: `endpoint` (`127.0.0.1:8155/v1/systemone`), `allowRemoteEndpoint` (`false`), `model` (`Phocinae-Largha-150M-v1`), `timeoutMs` (`3000`), `escalateAt` (`0.6`), `maxStateChars` (`4096`), `permuteChoice` (`false`).
- **Pre-Execution-Gate (`gate.*`)**: `gate.enabled` (`true`), `gate.mode` (`harm`), `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), `gate.tools` (`['*']`), `gate.failMode` (`closed`), `gate.riskyDecision` (`deny`), `gate.audit` (`true`).

## Sicherheitsgrenzen, Berechtigungen und bekannte Einschränkungen

- **Standardmäßig nur Loopback**: Externe Ziele sind blockiert, sofern nicht `allowRemoteEndpoint: true` gesetzt ist.
- **Fail-Closed-Sicherheit**: Bei `gate.failMode: closed` führt ein Ausfall von `phocinae-server` zu `ask`.
- **Recall-Unterschiede**: Destruktiver Recall liegt bei `0.97` (`harm`), `0.74` (`tri-state`) und `0.00` (`noul`); produktiv `harm` belassen.
- **Externe Laufzeit**: `phocinae-server` und `Phocinae-Largha-150M-v1` sind nicht im npm-Paket enthalten.

## Kompatibilität

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` PTC)
- **Node.js**: `^24.22.3 || >=26.13.1`
- **Cordis ID**: `perrylink-phocinae`
- **Inferenz-Backend**: Lokaler `phocinae-server` (`/v1/systemone`, `Phocinae-Largha-150M-v1`)

## Erweiterungen und fortgeschrittene Nutzung

- **Gezieltes Tool-Gating**: `gate.tools` auf riskante Tools einschränken, um Leseaufrufe zu beschleunigen.
- **Positionsbias reduzieren**: `permuteChoice: true` bei wichtigen Einfachauswahlen aktivieren.
- **Schrittweiser Rollout**: Zunächst `gate.riskyDecision: ask` prüfen, danach auf `deny` verschärfen.

## FAQ

**Was passiert, wenn `phocinae-server` nicht läuft?**
Aufrufe laufen nach `timeoutMs` (Standard 3 Sekunden) ins Timeout und fallen unter `failMode: closed` auf `ask` zurück.

**Warum ist `harm` der Standardmodus?**
`harm` erreicht `0.97` Recall gegenüber `0.74` (`tri-state`) und `0.00` (`noul`).

**Kann `phocinae-server` auf einem LAN-GPU-Host laufen?**
Ja, mit `allowRemoteEndpoint: true` und entsprechender `endpoint`-Angabe in `cordis.patch.yml`.

## Ökosystem und Interoperabilität

`dsh-phocinae` gehört zur PerryLink-Plugin-Familie für DeepSeek Harness. Katalog unter [docs/family.md](docs/family.md).

## Entwicklung und Lizenz

```bash
npm install
npm test
```

Lizenziert unter [Apache-2.0](LICENSE). Das Modell `Phocinae-Largha-150M-v1` unterliegt seiner eigenen Upstream-Lizenz.
