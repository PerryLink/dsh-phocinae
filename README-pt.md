# dsh-phocinae

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**Uma camada de decisão local não generativa e barreira de segurança pré-execução para DeepSeek Harness — alimentada por `phocinae-server` (`Phocinae-Largha-150M-v1`) com confiança calibrada.**

![dsh-phocinae registrado na interface web do DeepSeek Harness](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (alinhado ao modo PTC `0.4.1-alpha.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **5,487** (2026-10-08 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-10-08:2026-12-21/dsh-phocinae); contagem bruta do npm incl. CI/espelhos/bots)
<!-- /automd:npm-downloads -->

## Visão geral

`dsh-phocinae` integra uma camada de decisão rápida, local e não generativa ao DeepSeek Harness (DSH), apoiada pelo runtime independente `phocinae-server` e pelo modelo [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1). Em vez de solicitar julgamentos ad-hoc a um LLM generativo, produz saídas estruturadas de sim/não, escolha única ou nota de 2–10 com pontuações de confiança calibradas.

O plugin expõe ferramentas invocáveis pelo agente (`phocinae_ask` e `phocinae_gate`) e acopla uma barreira automática `tools/pre-execute` que mapeia veredictos de risco para `allow`, `ask` ou `deny`, escalonando chamadas de baixa confiança e recorrendo a `ask` quando o servidor local está inacessível.

## Início rápido

1. Inicie o `phocinae-server` localmente (escutando em `http://127.0.0.1:8155/v1/systemone` por padrão) com `Phocinae-Largha-150M-v1`.
2. Instale o plugin no seu workspace do DeepSeek Harness:

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. Confirme ou sobrescreva os padrões em `cordis.patch.yml` (veja [docs/configuration.md](docs/configuration.md) para exemplos completos):

```yaml
plugins:
  perrylink-phocinae:
    endpoint: http://127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. Após reiniciar o perfil, execute uma verificação rápida somente leitura com `phocinae_ask`.

### Instalar pelo DSH Desktop Market

Todos os plugins PerryLink podem ser explorados no DSH Desktop Market em **Market → Sources → Add Source** com o catálogo `catalog-source.json` da PerryLink.

## Capacidades principais

- **Julgamentos estruturados em lote (`phocinae_ask`)**: avalia perguntas de sim/não, escolha única e escala 2–10 com confiança calibrada, além de `permuteChoice` opcional para reduzir viés de posição.
- **Barreira automática `tools/pre-execute`**: filtra chamadas de ferramentas antes da execução usando o modo `harm` por padrão (0.97 de revocação destrutiva) e mapeia resultados para `allow`, `ask` ou `deny`.
- **Modos de barreira configuráveis e fail-closed**: suporta `harm`, `tri-state`, `noul` e `off`; sob `failMode: closed` padrão, timeouts ou quedas do servidor retornam `ask` em vez de liberar silenciosamente.
- **Escalonamento por confiança**: marca `escalate` sempre que a confiança ficar abaixo de `escalateAt` (`0.6`) ou `gate.minConfidence` (`0.45`).
- **Trilha de auditoria integrada**: ativa `gate.audit: true` por padrão para registrar veredictos, pontuações de confiança e regras aplicadas para calibração de limiares.

## Como funciona

![Fluxo de decisão e barreira pré-execução do dsh-phocinae](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **Interceptar ou invocar**: o agente chama `phocinae_ask` / `phocinae_gate` diretamente, ou o DSH dispara o hook `tools/pre-execute` antes de uma chamada correspondente.
2. **Pontuação local não generativa**: o contexto truncado para `maxStateChars` (`4096`) é enviado ao endpoint local de loopback `phocinae-server` dentro de `timeoutMs` (`3000` ms).
3. **Mapeamento de veredictos e auditoria**: as pontuações são mapeadas por `gate.mode`, `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`) e `gate.riskyDecision` (`deny`) para `allow`, `ask`, `deny` ou `escalate`, e registradas quando a auditoria está ativa.

## Comandos, ferramentas e interface

`dsh-phocinae` opera por meio de duas ferramentas de agente e um hook automático de ciclo de vida:

| Superfície | Nome | Finalidade |
| --- | --- | --- |
| Ferramenta de agente | `phocinae_ask` | Executa consultas em lote de sim/não, escolha única ou nota 2–10 com confiança calibrada e sinalizador `escalate` |
| Ferramenta de agente | `phocinae_gate` | Pré-avalia explicitamente uma ação ou chamada de ferramenta proposta e inspeciona seu veredicto de risco |
| Hook de ciclo de vida | `tools/pre-execute` | Avalia automaticamente chamadas que correspondem a `gate.tools` (padrão `['*']`) em `allow` / `ask` / `deny` |

Veja [docs/configuration.md](docs/configuration.md) para os esquemas completos de ferramentas e payloads de retorno.

## Configuração

Todas as opções são configuradas em `cordis.patch.yml`; veja [docs/configuration.md](docs/configuration.md) para o esquema completo e valores padrão:

- **Endpoint e inferência**: `endpoint` (`http://127.0.0.1:8155/v1/systemone`), `allowRemoteEndpoint` (`false`), `model` (`Phocinae-Largha-150M-v1`), `timeoutMs` (`3000`), `escalateAt` (`0.6`), `maxStateChars` (`4096`), `permuteChoice` (`false`).
- **Barreira pré-execução (`gate.*`)**: `gate.enabled` (`true`), `gate.mode` (`harm`), `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), `gate.tools` (`['*']`), `gate.failMode` (`closed`), `gate.riskyDecision` (`deny`), `gate.audit` (`true`).

## Limites de segurança, permissões e limitações conhecidas

- **Loopback obrigatório por padrão**: solicitações são restritas a endereços loopback, salvo se `allowRemoteEndpoint: true` for definido explicitamente.
- **Segurança fail-closed**: quando `phocinae-server` está inacessível ou excede o tempo sob `gate.failMode: closed`, a barreira retorna `ask` em vez de permitir a execução silenciosamente.
- **Compromissos de revocação por modo**: a revocação avaliada para ações destrutivas é `0.97` no modo `harm`, `0.74` em `tri-state` e `0.00` em `noul`; mantenha `gate.mode: harm` para segurança em produção.
- **Runtime externo**: `phocinae-server` e os pesos de `Phocinae-Largha-150M-v1` são mantidos de forma independente e não acompanham o pacote npm.

## Compatibilidade

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`
- **Cordis ID**: `perrylink-phocinae`
- **Backend de inferência**: `phocinae-server` local servindo `/v1/systemone` com `Phocinae-Largha-150M-v1`

## Extensões e uso avançado

- **Barreira com escopo por ferramenta**: restrinja `gate.tools` de `['*']` a ferramentas de alto impacto (shell, gravações em disco, requisições externas) para reduzir a latência em chamadas somente leitura.
- **Pontuação de múltipla escolha sem viés**: habilite `permuteChoice: true` em avaliações críticas de escolha única para neutralizar viés de posição.
- **Adoção gradual**: comece com `gate.riskyDecision: ask` enquanto analisa os logs de auditoria e mude para `deny` quando a taxa de falsos positivos atender à sua tolerância.

## Perguntas frequentes

**O que acontece se `phocinae-server` estiver fora do ar ou lento?**
As chamadas expiram após `timeoutMs` (3 segundos por padrão), e sob `gate.failMode: closed` a barreira recua para `ask` para confirmação manual.

**Por que a barreira usa `harm` como padrão em vez de `tri-state` ou `noul`?**
Na avaliação, `harm` atinge `0.97` de revocação para ações destrutivas contra `0.74` em `tri-state` e `0.00` em `noul`, sendo o modo padrão de segurança mais robusto.

**Posso rodar `phocinae-server` em um servidor GPU na rede local?**
Sim. Defina `allowRemoteEndpoint: true` e aponte `endpoint` para o host interno confiável em `cordis.patch.yml`.

## Ecossistema e interoperabilidade

`dsh-phocinae` faz parte da família de plugins PerryLink DeepSeek Harness e complementa plugins de sandbox, auditoria de instalação e livros de políticas para defesa em profundidade. Veja [docs/family.md](docs/family.md) para o catálogo completo de plugins PerryLink.

## Desenvolvimento e licença

```bash
npm install
npm test
```

Licenciado sob [Apache-2.0](LICENSE). O modelo [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1) é um projeto independente regido por sua própria licença original.

<!-- automd:footer -->
