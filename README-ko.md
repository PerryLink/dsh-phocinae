# dsh-phocinae

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**DeepSeek Harness용 로컬 비생성형 의사결정 계층 및 실행 전 안전 게이트 — `phocinae-server`(`Phocinae-Largha-150M-v1`)와 보정된 신뢰도로 빠르게 판별합니다.**

![DeepSeek Harness 웹 UI에 등록된 dsh-phocinae](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

DSH `>=0.4.0-rc.1 <0.5.0-0`(`0.4.1-alpha.1` PTC 기본 모드 호환) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`

> npm 누적 다운로드: **5,487** (2026-10-08 ~ 2026-12-21; CI/미러/봇 포함)

## 개요

`dsh-phocinae`는 독립 오픈소스 `phocinae-server`와 경량 판별 모델 `Phocinae-Largha-150M-v1`을 DeepSeek Harness(DSH)에 연결하는 로컬 비생성형 의사결정 계층입니다. 생성형 LLM 대신 예/아니오, 단일 선택, 2–10점 평가를 보정된 신뢰도와 함께 반환합니다.

에이전트 도구(`phocinae_ask`, `phocinae_gate`)와 자동 `tools/pre-execute` 위험 게이트를 제공해 도구 호출을 `allow`, `ask`, `deny`로 분류하며, 저신뢰도나 서버 장애 시 수동 확인으로 안전하게 에스컬레이션합니다.

## 빠른 시작

> **필독(`failMode: closed` 기본값)**: 로컬 `phocinae-server`(기본 `127.0.0.1:8155`)가 먼저 실행되어 있어야 합니다. 기본 `gate.enabled: true`, `failMode: closed` 상태에서 **서버가 꺼져 있으면 모든 도구 호출이 타임아웃 후 `ask` 확인으로 전환됩니다**. 테스트 중에는 `gate.mode: off`로 설정할 수 있습니다.

1. 로컬에서 `phocinae-server`(기본 `127.0.0.1:8155/v1/systemone`)를 `Phocinae-Largha-150M-v1` 모델로 실행합니다.
2. DeepSeek Harness 워크스페이스에 플러그인을 설치합니다.

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. `cordis.patch.yml`에서 엔드포인트와 게이트 모드를 확인합니다(상세 예시: [docs/configuration.md](docs/configuration.md)):

```yaml
plugins:
  perrylink-phocinae:
    endpoint: 127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. 프로필 재시작 후 `phocinae_ask`로 읽기 전용 명령의 위험 여부를 테스트합니다.

### DSH Desktop 마켓에서 설치

모든 PerryLink 플러그인은 DSH Desktop 마켓의 **Market → Sources → Add Source**에서 `catalog-source.json`을 추가해 탐색 및 설치할 수 있습니다.

## 핵심 기능

- **배치 구조화 판별(`phocinae_ask`)**: 예/아니오, 단일 선택, 2–10점 평가를 보정 신뢰도와 함께 처리하며 `permuteChoice`로 위치 편향을 완화합니다.
- **자동 `tools/pre-execute` 게이트**: 기본 `harm` 모드(파괴적 작업 재현율 0.97)로 실행 전 심사 후 `allow`, `ask`, `deny`를 반환합니다.
- **유연한 모드와 Fail-Closed**: `harm`, `tri-state`, `noul`, `off`를 지원하며 `failMode: closed`에서 장애 시 묵시적으로 허용하지 않습니다.
- **신뢰도 기반 에스컬레이션**: `escalateAt`(`0.6`) 또는 `gate.minConfidence`(`0.45`) 미만이면 `escalate`를 표시합니다.
- **감사 로그 내장**: 기본 `gate.audit: true`로 판정 결과, 신뢰도, 적용 규칙을 기록합니다.

## 동작 원리

![dsh-phocinae 로컬 의사결정 및 사전 게이트 흐름](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **가로채기 또는 직접 호출**: 에이전트가 `phocinae_ask` / `phocinae_gate`를 호출하거나 DSH가 `tools/pre-execute`를 트리거합니다.
2. **로컬 비생성 추론**: `maxStateChars`(`4096`)로 자른 문맥을 `timeoutMs`(`3000` ms) 내에 `phocinae-server`로 전송합니다.
3. **임계값 매핑 및 감사**: `gate.mode`, `gate.threshold`(`0.8`), `gate.minConfidence`, `gate.riskyDecision`(`deny`)에 따라 결과를 출력하고 기록합니다.

## 명령어, 도구 및 UI

두 개의 에이전트 도구와 하나의 라이프사이클 훅으로 동작합니다.

| 유형 | 이름 | 용도 |
| --- | --- | --- |
| 에이전트 도구 | `phocinae_ask` | 예/아니오, 단일 선택, 2–10점 평가를 보정 신뢰도와 함께 배치 실행 |
| 에이전트 도구 | `phocinae_gate` | 후보 작업이나 도구 호출의 위험도를 명시적으로 사전 평가 |
| 라이프사이클 훅 | `tools/pre-execute` | `gate.tools`(기본 `['*']`) 일치 호출을 `allow` / `ask` / `deny`로 자동 심사 |

자세한 스키마는 [docs/configuration.md](docs/configuration.md)를 참조하세요.

## 설정

모든 설정은 `cordis.patch.yml`에 정의합니다([docs/configuration.md](docs/configuration.md) 참조):

- **연결 및 추론**: `endpoint`(`127.0.0.1:8155/v1/systemone`), `allowRemoteEndpoint`(`false`), `model`(`Phocinae-Largha-150M-v1`), `timeoutMs`(`3000`), `escalateAt`(`0.6`), `maxStateChars`(`4096`), `permuteChoice`(`false`).
- **사전 게이트(`gate.*`)**: `gate.enabled`(`true`), `gate.mode`(`harm`), `gate.threshold`(`0.8`), `gate.minConfidence`(`0.45`), `gate.tools`(`['*']`), `gate.failMode`(`closed`), `gate.riskyDecision`(`deny`), `gate.audit`(`true`).

## 보안 경계, 권한 및 알려진 제한

- **기본 루프백 제한**: `allowRemoteEndpoint: true`를 명시하지 않으면 로컬 루프백 주소만 허용합니다.
- **Fail-Closed 안전성**: 기본 `gate.failMode: closed`에서 서버 장애 시 `ask`로 폴백합니다.
- **모드별 재현율 차이**: 파괴적 작업 재현율은 `harm` `0.97`, `tri-state` `0.74`, `noul` `0.00`이므로 운영 환경에서는 `harm`을 유지하세요.
- **외부 런타임**: `phocinae-server`와 `Phocinae-Largha-150M-v1` 가중치는 npm 패키지에 포함되지 않습니다.

## 호환성

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`(`0.4.1-alpha.1` PTC 기본 모드 호환)
- **Node.js**: `^24.22.3 || >=26.13.1`
- **Cordis ID**: `perrylink-phocinae`
- **추론 백엔드**: 로컬 `phocinae-server`(`/v1/systemone`, `Phocinae-Largha-150M-v1`)

## 확장 및 고급 사용법

- **도구 화이트리스트 축소**: `gate.tools`를 고위험 도구로 좁혀 읽기 전용 지연을 줄일 수 있습니다.
- **선택지 순열 검증**: 중요한 분류 작업에서 `permuteChoice: true`를 활성화하세요.
- **점진적 적용**: 초기에 `gate.riskyDecision: ask`로 감사 로그를 점검한 뒤 `deny`로 전환하세요.

## FAQ

**`phocinae-server`가 꺼져 있으면 어떻게 되나요?**
`timeoutMs`(기본 3초) 후 타임아웃되며, `failMode: closed`에 따라 `ask` 수동 확인으로 전환됩니다.

**왜 기본 모드가 `harm`인가요?**
평가에서 `harm`은 `0.97` 재현율을 기록해 `tri-state`(`0.74`)와 `noul`(`0.00`)보다 훨씬 높습니다.

**LAN GPU 서버에 배포할 수 있나요?**
네. `cordis.patch.yml`에 `allowRemoteEndpoint: true`와 신뢰된 내부 주소를 설정하면 됩니다.

## 생태계 및 상호운용성

`dsh-phocinae`는 PerryLink DeepSeek Harness 플러그인 패밀리의 일부입니다. 전체 목록은 [docs/family.md](docs/family.md)를 확인하세요.

## 개발 및 라이선스

```bash
npm install
npm test
```

[Apache-2.0](LICENSE) 라이선스를 따릅니다. `Phocinae-Largha-150M-v1` 모델은 별도의 업스트림 라이선스가 적용됩니다.
