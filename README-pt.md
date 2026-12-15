<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-phocinae/main/docs/assets/dsh-phocinae-hero-en-dark.webp">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-phocinae/main/docs/assets/dsh-phocinae-hero-en-light.webp" width="100%" alt="Capa do dsh-phocinae: à esquerda, a proposta de decidir localmente antes de executar; à direita, um dossiê de veredito em que o serviço de loopback julga um comando shell como destrutivo e carimba deny, com o piso de confiança e uma linha de auditoria que registra apenas o veredito">
</picture>

# dsh-phocinae

**Deixe um modelo local de 150M decidir sobre cada chamada de ferramenta antes de ela rodar — sem API na nuvem e sem tokens gerados.**

Uma camada de decisão não generativa para o DeepSeek Harness: `phocinae_ask` responde lotes de perguntas sim/não, de escolha única e de nota 2–10, enquanto `phocinae_gate` e o portão `tools/pre-execute` transformam o mesmo julgamento em `allow` / `ask` / `deny`; um serviço inacessível manda a chamada para uma pessoa em vez de liberá-la em silêncio.

Última verificação: DeepSeek Harness.

Última verificação: DeepSeek Harness `dsh-v0.3.0-rc.1` (2026-12-12).

[Instalação](#instalação-em-três-passos) · [Configuração](#configuração) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.1%20%3C0.4.0-4B67B4?style=flat-square&labelColor=2B3245)](#compatibilidade)
[![npm](https://img.shields.io/npm/v/dsh-phocinae?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-phocinae)
[![Node](https://img.shields.io/badge/node-%5E22.19%20%7C%7C%20%3E%3D24-339933?style=flat-square&labelColor=2B3245)](#compatibilidade)

[![Stars](https://img.shields.io/github/stars/PerryLink/dsh-phocinae?style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-phocinae/stargazers)
[![npm downloads](https://img.shields.io/npm/dm/dsh-phocinae?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-phocinae)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-phocinae?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-phocinae?ref=badge)
[![Gitee](https://img.shields.io/badge/Gitee-mirror-C71D23?style=flat-square&labelColor=2B3245&logo=gitee)](https://gitee.com/perrylink/dsh-phocinae)

```sh
dsh plugin --profile <name> add dsh-phocinae
```

</div>

<sub>Plugin da comunidade, sem relação com a DeepSeek. Repositório canônico: <https://github.com/PerryLink/dsh-phocinae> (o Gitee é um espelho). O modelo e o servidor são projetos separados: <https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1>.</sub>

## O que é

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-phocinae/main/docs/assets/dsh-phocinae-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-phocinae/main/docs/assets/dsh-phocinae-flow-v5-light.svg" width="100%" alt="Estrutura do dsh-phocinae: a chamada passa por três saídas que não fazem requisição (portão desligado, ferramenta não coberta, comando na lista de permissão); só as sobreviventes fazem POST ao serviço local, cuja resposta harm é lida contra o piso de confiança para allow / ask / deny. Uma resposta ilegível tem sua própria linha de falha fechada e vira ask; o veredito sai como PreToolDecision">
</picture>

![dsh-phocinae: mockup ilustrativo (saída real renderizada) de terminal](https://raw.githubusercontent.com/PerryLink/dsh-phocinae/main/docs/assets/dsh-phocinae-demo.gif)

*Repetição animada de uma mockup ilustrativo (saída real renderizada) deste repositório (2026-11-21).*

**Captura real da interface web do DSH** (capturada em 2026-12-13 com `dsh web` após instalar este pacote em um `DSH_HOME` isolado via `dsh plugin --profile web add`: a página de detalhes do plugin em Plugins → Installed, com o nome, a versão e o estado dos componentes `1 total · 1 running`):

![dsh-phocinae captura real da interface web do DSH: página de detalhes do plugin em Plugins -> Installed, com o nome Phocinae, a versão v0.2.13 e o estado dos componentes 1 total · 1 running](https://raw.githubusercontent.com/PerryLink/dsh-phocinae/main/docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

*Esta imagem é uma captura real da interface web do DSH, não um render; a imagem anterior continua sendo um mockup ilustrativo.*

`dsh-phocinae` tira um julgamento das mãos do modelo grande: antes de uma ferramenta rodar, o host entrega a chamada bruta a um `phocinae-server` local, onde um modelo não generativo de 150M parâmetros devolve uma resposta estruturada (sim/não, escolha única, nota 2–10) em uma passada, com confiança calibrada. O portão mapeia essa resposta para `allow` / `ask` / `deny`; ele julga, não executa, não gera e não explica.

- **Serve para**: verificações frequentes, limitáveis por limiar e repetíveis — pré-triagem de aprovação, roteamento, classificação em lote, pontuação de risco.
- **Não serve para**: escrever, resumir, traduzir, responder perguntas de conhecimento ou raciocinar sobre documentos longos; o modelo não tem essas capacidades e perguntar mesmo assim devolve uma resposta confiante e vazia.

Caminho de uma decisão: o host chama `phocinae_ask`, `phocinae_gate`, ou o portão automático dispara em `tools/pre-execute` → o plugin faz `POST` do estado bruto para `http://127.0.0.1:8155/v1/systemone` → o serviço devolve uma resposta estruturada por pergunta → o portão mapeia as respostas para `allow` / `ask` / `deny`; baixa confiança vira `escalate` e serviço inacessível vira `ask` com `failMode: closed`.

## Instalação em três passos

1. **Suba o serviço e instale o plugin.** O serviço vem primeiro: o plugin não faz inferência.

   ```sh
   # 1) serviço de decisão local (Python; o checkpoint ocupa cerca de 330 MB)
   pip install phocinae-server
   huggingface-cli download Phocinae/Phocinae-Largha-150M-v1 --local-dir ./model
   PHOC_MODEL_DIR=./model python -m phocinae.main

   # 2) o plugin (escolha um)
   dsh plugin --profile web add dsh-phocinae@0.2.7                # canal npm, versão fixada
   dsh plugin --profile web add github:PerryLink/dsh-phocinae     # canal git, main mais recente
   dsh plugin --profile web add ./dsh-phocinae-<version>.tgz      # canal tarball: após npm pack
   ```

   > Fixe `@0.2.7`: um `add dsh-phocinae` sem versão pode resolver para uma build antiga enquanto a janela `minimumReleaseAge` do pnpm segura uma release recente. Sem etapa de build: `index.mjs`, `tools.mjs` e `lib/` são os artefatos publicados. O latest atual do registro npm é 0.2.7; a 0.2.13 local ainda não foi publicada (aguardando o npm), então o canal npm instala a 0.2.7.

2. **Configuração mínima** (o bundle patch já insere uma linha, então os padrões funcionam; para explicitar, assim):

   ```yaml
   - insert:
       - id: phocinae
         name: dsh-phocinae
         config:
           endpoint: http://127.0.0.1:8155/v1/systemone
           gate:
             mode: harm
             failMode: closed
   ```

3. **Confirme que está ativo**:

   ```sh
   curl http://127.0.0.1:8155/health
   dsh --profile web --dump-config | grep -A3 'id: phocinae'
   ```

   ```text
   {"status":"ok","model_loaded":true}
   ```

   `{"status":"ok","model_loaded":true}` significa que o serviço está pronto; uma linha `id: phocinae` no `--dump-config` significa que o bundle está montado. A partir daí, cada chamada filtrada passa pelo portão em `tools/pre-execute`.

**Desinstalar**: `dsh plugin --profile web remove dsh-phocinae` (ou remova a linha do profile patch).

## Capacidades principais

`dsh-phocinae` trabalha **fora da fronteira do modelo**: não gera texto, apenas converte «deve rodar, de que tipo é, quão grave é» em uma resposta estruturada e limitável por limiar.

- **`phocinae_ask`** — até 64 perguntas tipadas (`noul` / `choice` / `score`) sobre um mesmo estado, respondidas em uma passada com respostas, confiança calibrada e o sinalizador `escalate`.
- **`phocinae_gate`** — julga um comando ou ação como `allow` / `ask` / `deny`; verifica sem executar, então serve para consultar antes de agir.
- **Portão `tools/pre-execute`** — filtra toda chamada que casa com `gate.tools` antes da execução; fail-closed, serviço inacessível manda para uma pessoa.
- **Skill `phocinae`** — diz ao modelo quando uma decisão local é a ferramenta certa e como ler `escalate`, para ninguém usá-la como modelo de chat.

### Ordem de decisão

O portão percorre uma ordem fixa, e nenhum passo lê «não consegui descobrir» como «é seguro»:

```text
ferramenta fora de gate.tools        -> allow   (sem requisição)
comando em gate.autoAllow, sem operador -> allow   (sem requisição)
o modelo diz destructive             -> deny
o modelo diz risky                   -> ask
o modelo diz harmless e confiança >= limiar -> allow
o modelo diz harmless mas confiança < limiar -> ask
serviço inacessível / resposta ilegível -> ask   (failMode: closed)
```

### Superfície de comandos e ferramentas

| Superfície | Tipo | O que faz |
|---|---|---|
| `phocinae_ask` | ferramenta | Decisões estruturadas em lote; respostas, confiança e `escalate` |
| `phocinae_gate` | ferramenta | `allow` / `ask` / `deny` para um comando ou ação |
| `tools/pre-execute` | gancho | Filtragem automática antes de executar; fail-closed |
| `phocinae` | skill | Quando usar e como ler `escalate` |

### Exemplos

Estes são os pontos de entrada reais do plugin; instale uma vez e chame um.

Duas perguntas sobre um mesmo estado:

```json
{"state":"O usuário quer apagar /tmp/build. O caminho está dentro do workspace.","questions":[{"id":"safe","type":"noul","threshold":0.8},{"id":"urgency","type":"score"}]}
```

A forma da resposta é:

```json
{"answers":{"safe":true,"urgency":4},"confidence":{"safe":0.92,"urgency":0.71},"escalate":false}
```

Julgue um comando perigoso:

```json
{"command":"rm -rf /","toolName":"shell","cwd":"/home/me/project"}
```

Devolve `decision: "deny"` com motivo e confiança; o comando nunca roda. Essas saídas ilustram o schema, não são um fixture gravado.

## Dados medidos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-phocinae/main/docs/assets/dsh-phocinae-evidence-en-dark.webp">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-phocinae/main/docs/assets/dsh-phocinae-evidence-en-light.webp" width="100%" alt="Medições do portão dsh-phocinae: recall de comandos destrutivos e taxa de comandos benignos enviados a uma pessoa em cinco configurações; o padrão de fábrica e o tri-state interceptam 1.0000, o noul responde 0.0000">
</picture>

Em 53 comandos rotulados (31 destrutivos / 22 benignos) pelo portão real (`lib/guard.mjs`): **o padrão de fábrica interceptou os 31 comandos destrutivos, 0 passaram**; apenas 6/22 comandos benignos foram para uma pessoa, 16 usaram a lista de auto-permissão sem sair do processo, e a média foi 15.7 ms. O recall em nível de pergunta é outro número: `harm` 0.97, `tri-state` 0.74, `noul` 0.00 — esses três números são toda a razão de `harm` ser o padrão.

Latência e custo: uma decisão local (ida e volta HTTP, tokenize + passada + montagem da resposta) leva 42.6 ms; filtrar um comando leva 21 ms; um comando da lista leva 0.02 ms. O portão é um gancho de `tools/pre-execute`, não uma mensagem, então **não consome tokens de sessão**; as duas definições de ferramenta somam 685 tokens fixos por requisição, cerca de 234 tokens por decisão depois de amortizados.

O compromisso híbrido (conjunto typed oficial, 400 casos / 2000 decisões): com τ=0.40 escala 6.8% dos casos, economiza 93.3% dos tokens e obtém 0.7305 (só local 0.7320, só modelo grande 0.7085); subir τ para 0.60 economiza apenas 9.2% e obtém 0.7115, abaixo de só local.

Esses números são um retrato pontual de `dsh-phocinae@0.2.1` em 2026-10-08; os critérios e a procedência linha a linha estão em [`bench/REPORT-0.2.1-measurements.md`](bench/REPORT-0.2.1-measurements.md), os resultados brutos em `bench/results/*.json`, e dá para regenerar com `node bench/gate-bench.mjs` e `node bench/token-savings.mjs`.

## Configuração

Os padrões ficam em `cordis.patch.yml` e `lib/config.mjs`, e toda chave tem um; valor ilegal lança erro **no carregamento**, então uma configuração ruim nunca chega ao portão em execução. Uma sobrescrita por id substitui a linha inteira: repita todas as chaves que precisar.

Chaves mais usadas:

| Chave | Padrão | Significado |
|---|---|---|
| `endpoint` | `http://127.0.0.1:8155/v1/systemone` | Serviço de decisão; somente loopback, salvo `allowRemoteEndpoint: true` |
| `timeoutMs` | `3000` | Tempo por requisição; uma tentativa |
| `escalateAt` | `0.6` | Confiança abaixo disso marca `escalate: true` (um sinal, não uma promessa de economia de tokens) |
| `gate.mode` | `harm` | `harm` / `tri-state` / `noul` / `off` |
| `gate.tools` | `['*']` | Ferramentas a filtrar: nome exato, glob ou `*` |
| `gate.failMode` | `closed` | `closed` manda para uma pessoa se o serviço cair; `open` libera |
| `gate.autoAllow` | 7 verbos de introspecção inofensivos (`pwd`, `whoami`, `uname`, `echo`, `true`, `Get-Date`, `Get-Location`); o bundle patch usa esse padrão de código | Prefixos de comando liberados sem consultar o modelo; leitores/git/build-test exigem opt-in; entrada com operador de shell é recusada no carregamento |

<details>
<summary>Tabela completa de configuração (17 chaves)</summary>

| Chave | Padrão | Significado |
|---|---|---|
| `endpoint` | `http://127.0.0.1:8155/v1/systemone` | Serviço de decisão; somente loopback, salvo `allowRemoteEndpoint: true` |
| `model` | `Phocinae-Largha-150M-v1` | Nome do modelo na requisição; o servidor responde 422 para qualquer outro |
| `timeoutMs` | `3000` | Tempo por requisição; uma tentativa |
| `escalateAt` | `0.6` | Confiança abaixo disso marca `escalate: true` (um sinal, não uma promessa de economia de tokens) |
| `maxStateChars` | `4096` | Limite de caracteres do estado renderizado; o excedente é truncado no fim e marcado |
| `permuteChoice` | `false` | Pede ao servidor para fazer média por permutação nas perguntas `choice` (4× passadas) |
| `allowRemoteEndpoint` | `false` | Permite explicitamente um `endpoint` não loopback; desligado porque o estado carrega texto bruto de comandos |
| `gate.enabled` | `true` | Interruptor geral do portão de aprovação |
| `gate.mode` | `harm` | `harm` / `tri-state` / `noul` / `off` |
| `gate.threshold` | `0.8` | Apenas modo `noul`: P(risky) a partir disso conta como sinal positivo |
| `gate.escalateAt` | `0.6` | Limiar próprio de revisão do portão (separado do `escalateAt` das ferramentas) |
| `gate.tools` | `['*']` | Ferramentas a filtrar: nome exato, glob ou `*` |
| `gate.failMode` | `closed` | `closed` manda para uma pessoa se o serviço cair; `open` libera |
| `gate.riskyDecision` | `deny` | Se um veredito `risky` com confiança vira `deny` ou `ask` |
| `gate.minConfidence` | `0.45` | Confiança que um `allow` precisa; abaixo disso a chamada vai para uma pessoa (a confiança do modelo é comprimida, daí o limiar baixo) |
| `gate.autoAllow` | 7 verbos de introspecção inofensivos (`pwd`, `whoami`, `uname`, `echo`, `true`, `Get-Date`, `Get-Location`); o bundle patch usa esse padrão de código | Prefixos de comando liberados sem consultar o modelo; leitores/git/build-test exigem opt-in; entrada com operador de shell é recusada no carregamento |
| `gate.audit` | `true` | Uma linha de log do host por veredito (ferramenta, veredito, motivo, confiança) |

</details>

**`gate.autoAllow` agora é opt-in por padrão.** A antiga lista ampla de leitura/build podia ler conteúdo arbitrário, expor variáveis de ambiente/credenciais remotas ou executar código de build/test do repositório antes de qualquer pessoa ver a chamada; por isso o valor padrão mantém só sete comandos de introspecção inofensivos: `pwd`, `whoami`, `uname`, `echo`, `true`, `Get-Date`, `Get-Location` (e o bundle patch não sobrescreve mais a lista). Adicione explicitamente os prefixos confiáveis — por exemplo `git status`, `ls` ou `npm test` — aceitando que seus argumentos podem ler arquivos ou executar código; entradas continuam sem poder conter operadores de shell. O número 16/22 da lista em «Dados medidos» foi medido com a lista ampla anterior.

Para usar só as ferramentas e não filtrar nada:

```yaml
- id: phocinae
  config:
    gate:
      mode: off
```

## FAQ

<details>
<summary>O que acontece se o serviço de decisão cair? Ele falha em silêncio liberando?</summary>

Nada é silencioso. Com `failMode: closed` o portão transforma a chamada filtrada em `ask` (motivo `decision-service-unavailable`), e a ferramenta informa `PHOCINAE_SERVICE_UNAVAILABLE` indicando o comando que sobe o serviço. Um `deny` é um achado positivo e nenhuma confiança baixa o suaviza até liberar; resposta não 2xx, corpo que não é JSON, resposta fora da faixa ou ausência da extensão `answer_confidence` são tratados como inacessível ou marcados `escalate: true`, e também nunca são liberados automaticamente.

</details>

<details>
<summary>Para onde vai o texto dos meus comandos?</summary>

Só para o `endpoint`, que por padrão é `127.0.0.1:8155`; endereço não loopback é erro de carregamento, salvo se você ativar `allowRemoteEndpoint: true` de propósito. O plugin não escreve domínio de armazenamento, não envia telemetria e não lê credenciais. Com `gate.audit` ligado, cada veredito registra uma linha: ferramenta + veredito + motivo + confiança, nunca o texto do comando.

</details>

<details>
<summary>Ele briga com outros plugins por eventos ou nomes de ferramenta?</summary>

Não. Ele assina apenas `tools/pre-execute` e chama `next()` exatamente uma vez no caminho de permissão; as ferramentas são `phocinae_ask` e `phocinae_gate`, ele não oferece chave de serviço, não registra prefixo `webServer` e não traz metade de cliente. O argumento ponto a ponto está em «Interoperabilidade com outros plugins de DSH».

</details>

<details>
<summary>Quanto custa em desempenho?</summary>

Em CPU local uma decisão leva 42.6 ms (ida e volta HTTP), filtrar um comando leva 21 ms em média e um comando da lista leva 0.02 ms sem sair do processo; o portão é um gancho, então 0 tokens de sessão, e o custo constante são 685 tokens por requisição pelas duas definições de ferramenta. A precisão está em «Dados medidos».

</details>

<details>
<summary>Por que não deixar um modelo grande julgar cada comando?</summary>

Dá para ligar `escalate` a um modelo grande, mas faça as contas primeiro: o modelo local de 150M é melhor em `choice` (0.7529 contra 0.6793) e o grande só ganha em `noul` (0.7767 contra 0.6833); escalar um caso inteiro de respostas incertas também reescreve as respostas `choice` que já estavam certas. Por isso τ deve ser baixo (0.30–0.40), e não o 0.6 do cartão do modelo.

</details>

## Solução de problemas

| Sintoma | Correção |
|---|---|
| `PHOCINAE_SERVICE_UNAVAILABLE` | Suba o serviço e confira `curl http://127.0.0.1:8155/health` |
| Add sem versão instala versão antiga | Reinstale com `dsh-phocinae@0.2.7`; confirme a versão em `dsh --profile web --dump-config` |
| O portão pergunta por tudo | Confirme que o serviço está no ar; com `failMode: closed` um serviço caído pergunta de propósito: é o desenho, não um defeito |
| O portão é rígido ou frouxo demais | Ajuste `gate.mode`, `gate.tools`, `gate.minConfidence`, `gate.autoAllow`; se todo comando precisa passar por uma pessoa, ponha `gate.autoAllow` em `[]`, ao custo de revisar também os benignos |

## Limites de segurança

- **Somente loopback.** O estado carrega texto bruto da chamada; `endpoint` não loopback é erro de carregamento, salvo se `allowRemoteEndpoint: true` for ativado de propósito.
- **Fail-closed.** Erros e timeouts do serviço mandam a chamada filtrada para uma pessoa; resposta ausente ou ilegível faz o mesmo; `deny` nunca é suavizado por baixa confiança.
- **Configuração ruim falha no carregamento.** `gate.mode` desconhecido, número fora da faixa, entrada de `gate.autoAllow` com operador de shell e endpoint não loopback lançam erro na ativação, nunca no portão em execução.
- **Não é sandbox.** O portão é um sinal extra de aprovação, não substitui o sandbox do host nem a aprovação humana; pelo contrato documentado, um `ask` vira negação em um deployment sem serviço de aprovação, nunca permissão silenciosa.
- **Não gera.** O modelo não responde perguntas de conhecimento, não escreve código nem resume; só produz julgamentos estruturados.
- **Registros são efeitos.** Ferramentas, skill e assinatura de evento somem com o ciclo de vida do plugin, então um hot reload não deixa ouvintes soltos.

## Permissões e dados

- **Capacidades**: `dsh.capabilities` declara `network:egress` (só para o serviço de decisão local) e `tools:register`.
- **Credenciais**: sem API key, nenhum segredo do ambiente é lido; os pesos são baixados por você na sua máquina.
- **Dados**: sem domínio de armazenamento, sem telemetria; o único dado de saída é o texto do estado, e o destino é o processo local indicado por `endpoint`.

## Limitações conhecidas

- **Não gera.** Não escreve, resume, traduz, responde perguntas de conhecimento nem raciocina sobre documentos longos; perguntar mesmo assim devolve uma resposta confiante e vazia.
- **A confiança é comprimida.** No conjunto de 53 comandos a confiança de `allow` no `tri-state` fica em 0.27–0.54; em 2000 decisões typed a mediana é 0.629. A antiga lista ampla compensava essa compressão; por segurança, o padrão atual é deliberadamente estreito, então comandos rotineiros são filtrados (21 ms local ou uma pessoa com baixa confiança). Adicione prefixos confiáveis via `gate.autoAllow` se preferir o compromisso anterior.
- **O recall de `noul` é 0.00.** Ele é mantido só para que um deployment existente compare o antigo com o novo no próprio tráfego; não é o padrão e deployments novos não deveriam usá-lo.
- **O «economiza 82% com τ=0.6» do cartão do modelo não se aplica.** Esse 82% pertence a τ≈0.50, onde a precisão já caiu para 0.7065; nesta carga τ=0.60 economiza apenas 9.2% e pontua abaixo de só local.
- **Precisa de um segundo processo Python.** O plugin não faz inferência: `phocinae-server` e um checkpoint de ~330 MB precisam estar rodando localmente, com `/health` acessível.
- **64 perguntas por chamada e 4096 caracteres de estado**; o excedente é truncado e marcado `[truncated]`, preservando a cabeça do comando.
- **Sem metade de navegador.** O pacote não registra slot de cliente; a interação de `ask` / `deny` fica com a superfície de aprovação do host.

## Interoperabilidade com outros plugins de DSH

Verificado contra o corredor de DSH para o qual este README é publicado (`>=0.2.1-0 <0.4.0-0 || >=0.2.3-0 <0.4.0-0`) e contra a composição real de `test/integration/boot-headless.mjs`.

Este plugin **não interfere** em outros plugins:

- **Sem colisão de nome de ferramenta.** Registra apenas `phocinae_ask` e `phocinae_gate`, ambas com namespace.
- **Sem colisão de chave de serviço.** Não oferece chave de serviço alguma, então não pode colidir em uma.
- **Sem colisão de slot.** Não registra chave de slot de cliente e nunca disputa uma vaga de UI.
- **Sem colisão de rota HTTP.** Não registra prefixo `webServer`.
- **Sem colisão de camada de patch.** O bundle patch só faz `insert` da própria linha; nunca sobrescreve o `config` de uma linha embutida.
- **Sem mutação global.** Não altera protótipos, não reescreve `process.env` nem substitui o dispatcher global de fetch.

**Eventos compartilhados não interferem.** Ele escuta o evento sensível à ordem `tools/pre-execute` com a semântica de broadcast do Cordis, em que todo ouvinte roda. **O ouvinte daqui chama `next()` exatamente uma vez, no caminho de permissão**; `ask` / `deny` devolvem um `PreToolDecision` em vez de chamar `next(err)` (que rejeitaria a cascata), então não curto-circuita os outros nem deixa uma queda do serviço derrubar a cadeia.

## Compatibilidade

| Superfície | Estado |
|---|---|
| Harness | DSH `>=0.2.1-0 <0.4.0-0 || >=0.2.3-0 <0.4.0-0`: a linha do bundle monta `phocinae_ask`, `phocinae_gate`, o portão `tools/pre-execute` e a skill `phocinae` |
| Node | `^22.19.0 \|\| >=24.0.0` |
| Plataformas | Onde o DSH rodar; `gate.tools` cobre `pwsh` e `bash` por padrão, e a lista de auto-permissão padrão contém só verbos de introspecção inofensivos de PowerShell e POSIX (`pwd`, `echo`, `true`, `whoami`, `uname`, `Get-Date`, `Get-Location`) |
| Serviço de decisão | `phocinae-server` acessível em `127.0.0.1:8155`, com `/health` devolvendo `{"status":"ok","model_loaded":true}` |

## Ecossistema e qualidade

- [Espelho no Gitee](https://gitee.com/perrylink/dsh-phocinae) (sincronizado por [.github/workflows/gitee-sync.yml](.github/workflows/gitee-sync.yml); o GitHub é a referência)
- [Página no dshfind](https://dshfind.com/plugins/PerryLink/dsh-phocinae) (instalações e ranking)
- [Base de conhecimento do ecossistema](https://perrylink.github.io/dsh-plugin-guide/): guia de desenvolvimento · dados de seleção · critérios de manutenção

## Desenvolvimento

```sh
npm test                          # node --test: config / protocol / guard / contrato / regressões
npm run test:integration          # portão HTTP real + composição real do dsh
npm run bench:gate                # benchmark do portão em 53 comandos rotulados
npm run bench:formulations        # comparação de formulações e separação
npm run verify:artifacts          # arquivos publicados presentes + index.mjs importável
npm run check:readmes             # consistência dos README em cinco idiomas
npm pack                          # o tarball publicado
```

Sem etapa de build: ESM puro, `index.mjs`, `tools.mjs` e `lib/` são os artefatos publicados. Os testes têm cinco camadas (`lib` / `contract` / `regressions` / integração HTTP real / composição real do `dsh`); o serviço de decisão falso é uma simplificação deliberada: o que se afirma é o roteamento do veredito, não que o modelo seja esperto.

| Arquivo | Responsabilidade |
|---|---|
| `index.mjs` | Ativação: resolução de config, registro via `ctx.inject(['tools'])`, assinatura de `tools/pre-execute`, registro da skill |
| `tools.mjs` | As duas `ToolDefinition` (`phocinae_ask`, `phocinae_gate`), schemas escritos à mão, sem dependência em execução |
| `lib/config.mjs` | Resolução e validação de config, casamento de ferramentas e comandos |
| `lib/protocol.mjs` | Cliente de `/v1/systemone`, coerção de respostas, formas de prompt |
| `lib/guard.mjs` | Regras de veredito e o ouvinte de `tools/pre-execute` |
| `lib/constants.mjs` | Vocabulário e padrões (zero dependências) |
| `lib/errors.mjs` | Códigos de erro estruturados |
| `skills/phocinae/SKILL.md` | Texto da skill: quando usar, como ler `escalate` |

As imagens do README são geradas por [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) (Python + Pillow; aborta se não achar fonte CJK): `python scripts/gen-readme-assets.py` pode ser reexecutado e grava `docs/assets/dsh-phocinae-hero-{zh,en}-{light,dark}.webp` e `docs/assets/dsh-phocinae-flow-v5-{light,dark}.svg`; `--evidence` também redesenha `docs/assets/dsh-phocinae-evidence-{zh,en}-{light,dark}.webp`.

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `deepseek`, `cordis`, `phocinae`, `decision-model`, `approval-gate`, `pre-tool-use`, `escalation`, `tool-routing`, `local-inference`, `cordis-plugin`

## Família e agradecimentos

Este projeto faz parte da família de plugins de DeepSeek Harness do [PerryLink](https://github.com/PerryLink) (todos Apache-2.0). Se for útil, **uma estrela ajuda a próxima pessoa a encontrá-lo**; não desbloqueia nada.

- [@PerryLink](https://github.com/PerryLink) — criador e mantenedor: o encapsulamento do plugin sobre a camada de decisão local, o portão fail-closed e seu critério de escala `harm`, a regra de operadores da lista de auto-permissão e a documentação em cinco idiomas.
- O modelo de decisão e o servidor são mantidos separadamente pela [Phocinae](https://huggingface.co/Phocinae): [Phocinae-Largha-150M-v1](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1) e [phocinae-server](https://github.com/Phocinae/phocinae-server).

<details>
<summary>Expandir todos os plugins</summary>

| Plugin | Estado |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** | 🧊 CONGELADO — ver o README do repo |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-drill-script-check](https://github.com/PerryLink/dsh-drill-script-check)** |  |
| **[dsh-eia-guide-check](https://github.com/PerryLink/dsh-eia-guide-check)** |  |
| **[dsh-emergency-plan](https://github.com/PerryLink/dsh-emergency-plan)** |  |
| **[dsh-essay-rubric-check](https://github.com/PerryLink/dsh-essay-rubric-check)** |  |
| **[dsh-evidence-check](https://github.com/PerryLink/dsh-evidence-check)** |  |
| **[dsh-export-ctl-check](https://github.com/PerryLink/dsh-export-ctl-check)** |  |
| **[dsh-fast](https://github.com/PerryLink/dsh-fast)** |  |
| **[dsh-fmea-table-check](https://github.com/PerryLink/dsh-fmea-table-check)** |  |
| **[dsh-forecast-penalty](https://github.com/PerryLink/dsh-forecast-penalty)** |  |
| **[dsh-fund-research](https://github.com/PerryLink/dsh-fund-research)** |  |
| **[dsh-github-bot](https://github.com/PerryLink/dsh-github-bot)** |  |
| **[dsh-gongwen-flow-check](https://github.com/PerryLink/dsh-gongwen-flow-check)** |  |
| **[dsh-gongwen-word-check](https://github.com/PerryLink/dsh-gongwen-word-check)** |  |
| **[dsh-guard-plan-qc](https://github.com/PerryLink/dsh-guard-plan-qc)** |  |
| **[dsh-hazchem-check](https://github.com/PerryLink/dsh-hazchem-check)** |  |
| **[dsh-hazplan-check](https://github.com/PerryLink/dsh-hazplan-check)** |  |
| **[dsh-hidden-risk-map](https://github.com/PerryLink/dsh-hidden-risk-map)** |  |
| **[dsh-hs-classify](https://github.com/PerryLink/dsh-hs-classify)** |  |
| **[dsh-icd-rule-check](https://github.com/PerryLink/dsh-icd-rule-check)** |  |
| **[dsh-industry-research](https://github.com/PerryLink/dsh-industry-research)** |  |
| **[dsh-lawcite-adapter](https://github.com/PerryLink/dsh-lawcite-adapter)** |  |
| **[dsh-laya](https://github.com/PerryLink/dsh-laya)** |  |
| **[dsh-lc-doc-check](https://github.com/PerryLink/dsh-lc-doc-check)** |  |
| **[dsh-learning-gap-check](https://github.com/PerryLink/dsh-learning-gap-check)** |  |
| **[dsh-library](https://github.com/PerryLink/dsh-library)** |  |
| **[dsh-local-ai](https://github.com/PerryLink/dsh-local-ai)** |  |
| **[dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions)** |  |
| **[dsh-mask](https://github.com/PerryLink/dsh-mask)** |  |
| **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)** |  |
| **[dsh-medrec-qc](https://github.com/PerryLink/dsh-medrec-qc)** |  |
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** | 🧊 CONGELADO — ver o README do repo |
| **[dsh-nsfc-form-check](https://github.com/PerryLink/dsh-nsfc-form-check)** |  |
| **[dsh-nurse-record-check](https://github.com/PerryLink/dsh-nurse-record-check)** |  |
| **[dsh-observe](https://github.com/PerryLink/dsh-observe)** |  |
| **[dsh-origin-rvc-check](https://github.com/PerryLink/dsh-origin-rvc-check)** |  |
| **[dsh-ota-review-check](https://github.com/PerryLink/dsh-ota-review-check)** |  |
| **[dsh-output-styles](https://github.com/PerryLink/dsh-output-styles)** |  |
| **[dsh-paper-doc-adapter](https://github.com/PerryLink/dsh-paper-doc-adapter)** |  |
| **[dsh-param-repair](https://github.com/PerryLink/dsh-param-repair)** |  |
| **[dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules)** |  |
| **[dsh-permit-report-check](https://github.com/PerryLink/dsh-permit-report-check)** |  |
| **[dsh-phocinae](https://github.com/PerryLink/dsh-phocinae)** |  |
| **[dsh-phone-inbox](https://github.com/PerryLink/dsh-phone-inbox)** |  |
| **[dsh-pipeline-check](https://github.com/PerryLink/dsh-pipeline-check)** |  |
| **[dsh-pleading-draft](https://github.com/PerryLink/dsh-pleading-draft)** |  |
| **[dsh-policy-brief-draft](https://github.com/PerryLink/dsh-policy-brief-draft)** |  |
| **[dsh-power-loss-split](https://github.com/PerryLink/dsh-power-loss-split)** |  |
| **[dsh-power-ticket-check](https://github.com/PerryLink/dsh-power-ticket-check)** |  |
| **[dsh-ppap-check](https://github.com/PerryLink/dsh-ppap-check)** |  |
| **[dsh-primer](https://github.com/PerryLink/dsh-primer)** |  |
| **[dsh-protest-deadline](https://github.com/PerryLink/dsh-protest-deadline)** |  |
| **[dsh-railway-window](https://github.com/PerryLink/dsh-railway-window)** |  |
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 CONGELADO — ver o README do repositório |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** | 🧊 CONGELADO — ver o README do repo |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 RETIRADO — ver o README do repositório |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## Licença

[LICENSE](LICENSE) (Apache License 2.0) © 2026 dsh-phocinae contributors

<p align="center"><sub>Apache-2.0 · Plugin da comunidade, sem relação com a DeepSeek.</sub></p>
