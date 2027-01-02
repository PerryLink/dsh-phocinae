# dsh-phocinae

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**Una capa de decisión local no generativa y compuerta de seguridad previa a la ejecución para DeepSeek Harness — impulsada por `phocinae-server` (`Phocinae-Largha-150M-v1`) con confianza calibrada.**

![dsh-phocinae registrado en la interfaz web de DeepSeek Harness](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (compatible con `0.4.1-alpha.1` PTC) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **5,487** (2026-10-08 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-10-08:2026-12-21/dsh-phocinae); conteo bruto de npm incl. CI/espejos/bots)
<!-- /automd:npm-downloads -->

## Descripción general

`dsh-phocinae` integra una capa de decisión rápida, local y no generativa en DeepSeek Harness (DSH), respaldada por el entorno independiente `phocinae-server` y el modelo [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1). En lugar de pedir juicios ad-hoc a un LLM generativo, produce salidas estructuradas de sí/no, opción única o calificación de 2–10 con puntuaciones de confianza calibradas.

El plugin expone herramientas invocables por el agente (`phocinae_ask` y `phocinae_gate`) y adjunta una compuerta automática `tools/pre-execute` que asigna veredictos de riesgo a `allow`, `ask` o `deny`, escalando llamadas de baja confianza y recurriendo a `ask` cuando el servidor local no responde.

## Inicio rápido

1. Inicia `phocinae-server` localmente (escuchando en `http://127.0.0.1:8155/v1/systemone` por defecto) con `Phocinae-Largha-150M-v1`.
2. Instala el plugin en tu espacio de trabajo de DeepSeek Harness:

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. Confirma o sobrescribe los valores predeterminados en `cordis.patch.yml` (consulta [docs/configuration.md](docs/configuration.md) para ejemplos completos):

```yaml
plugins:
  perrylink-phocinae:
    endpoint: http://127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. Tras reiniciar tu perfil, prueba una comprobación rápida de solo lectura con `phocinae_ask`.

### Instalar desde DSH Desktop Market

Todos los plugins de PerryLink están disponibles en DSH Desktop Market mediante **Market → Sources → Add Source** con el catálogo `catalog-source.json` de PerryLink.

## Capacidades principales

- **Juicios estructurados por lotes (`phocinae_ask`)**: evalúa preguntas de sí/no, opción única y escala 2–10 con confianza calibrada, más `permuteChoice` opcional para reducir el sesgo de posición.
- **Compuerta automática `tools/pre-execute`**: filtra llamadas a herramientas antes de ejecutarse usando el modo `harm` por defecto (0.97 de recuperación destructiva) y asigna los resultados a `allow`, `ask` o `deny`.
- **Modos de compuerta configurables y cierre seguro**: admite `harm`, `tri-state`, `noul` y `off`; bajo `failMode: closed` por defecto, los tiempos de espera o caídas del servidor pasan a `ask` en lugar de permitir la ejecución en silencio.
- **Escalamiento por confianza**: marca `escalate` cuando la confianza cae por debajo de `escalateAt` (`0.6`) o `gate.minConfidence` (`0.45`).
- **Registro de auditoría integrado**: activa `gate.audit: true` por defecto para registrar veredictos, puntuaciones de confianza y reglas aplicadas para ajustar umbrales.

## Cómo funciona

![Flujo de decisión y compuerta previa a la ejecución de dsh-phocinae](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **Interceptar o invocar**: el agente llama directamente a `phocinae_ask` / `phocinae_gate`, o DSH dispara el gancho `tools/pre-execute` antes de una llamada coincidente.
2. **Puntuación local no generativa**: el contexto recortado a `maxStateChars` (`4096`) se envía al punto final local de bucle invertido `phocinae-server` dentro de `timeoutMs` (`3000` ms).
3. **Mapeo de veredictos y auditoría**: las puntuaciones se mapean mediante `gate.mode`, `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`) y `gate.riskyDecision` (`deny`) a `allow`, `ask`, `deny` o `escalate`, y se registran cuando la auditoría está activa.

## Comandos, herramientas e interfaz

`dsh-phocinae` opera mediante dos herramientas de agente y un gancho automático de ciclo de vida:

| Superficie | Nombre | Propósito |
| --- | --- | --- |
| Herramienta de agente | `phocinae_ask` | Ejecuta consultas por lotes de sí/no, opción única o calificación 2–10 con confianza calibrada e indicador `escalate` |
| Herramienta de agente | `phocinae_gate` | Pre-evalúa explícitamente una acción o llamada a herramienta propuesta e inspecciona su veredicto de riesgo |
| Gancho de ciclo de vida | `tools/pre-execute` | Evalúa automáticamente llamadas que coinciden con `gate.tools` (por defecto `['*']`) en `allow` / `ask` / `deny` |

Consulta [docs/configuration.md](docs/configuration.md) para ver los esquemas completos de herramientas y cargas devueltas.

## Configuración

Todos los ajustes se configuran en `cordis.patch.yml`; consulta [docs/configuration.md](docs/configuration.md) para el esquema completo y los valores predeterminados:

- **Punto final e inferencia**: `endpoint` (`http://127.0.0.1:8155/v1/systemone`), `allowRemoteEndpoint` (`false`), `model` (`Phocinae-Largha-150M-v1`), `timeoutMs` (`3000`), `escalateAt` (`0.6`), `maxStateChars` (`4096`), `permuteChoice` (`false`).
- **Compuerta previa (`gate.*`)**: `gate.enabled` (`true`), `gate.mode` (`harm`), `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), `gate.tools` (`['*']`), `gate.failMode` (`closed`), `gate.riskyDecision` (`deny`), `gate.audit` (`true`).

## Límites de seguridad, permisos y limitaciones conocidas

- **Bucle invertido obligatorio por defecto**: las solicitudes se restringen a direcciones loopback salvo que configures explícitamente `allowRemoteEndpoint: true`.
- **Seguridad fail-closed**: cuando `phocinae-server` no es alcanzable o agota el tiempo bajo `gate.failMode: closed`, la compuerta devuelve `ask` en lugar de permitir la ejecución silenciosamente.
- **Compensaciones de recuperación por modo**: la recuperación evaluada en acciones destructivas es `0.97` en modo `harm`, `0.74` en `tri-state` y `0.00` en `noul`; mantén `gate.mode: harm` para compuertas de seguridad en producción.
- **Entorno externo independiente**: `phocinae-server` y los pesos de `Phocinae-Largha-150M-v1` se mantienen por separado y no se distribuyen con el paquete npm.

## Compatibilidad

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`
- **Cordis ID**: `perrylink-phocinae`
- **Backend de inferencia**: `phocinae-server` local sirviendo `/v1/systemone` con `Phocinae-Largha-150M-v1`

## Extensiones y uso avanzado

- **Compuerta acotada por herramientas**: reduce `gate.tools` de `['*']` a herramientas de alto impacto (shell, escrituras en disco, solicitudes externas) para minimizar la latencia en llamadas de solo lectura.
- **Puntuación de opción múltiple sin sesgo**: activa `permuteChoice: true` en evaluaciones críticas de opción única para contrarrestar el sesgo de posición.
- **Despliegue gradual**: comienza con `gate.riskyDecision: ask` mientras revisas los registros de auditoría y cambia a `deny` cuando la tasa de falsos positivos sea aceptable.

## Preguntas frecuentes

**¿Qué ocurre si `phocinae-server` está caído o lento?**
Las llamadas vencen tras `timeoutMs` (3 segundos por defecto), y bajo `gate.failMode: closed` la compuerta pasa a `ask` para que puedas confirmar manualmente.

**¿Por qué la compuerta usa `harm` por defecto en lugar de `tri-state` o `noul`?**
En las pruebas, `harm` alcanza `0.97` de recuperación en acciones destructivas frente a `0.74` en `tri-state` y `0.00` en `noul`, siendo el modo de seguridad predeterminado más sólido.

**¿Puedo ejecutar `phocinae-server` en un servidor GPU de la red local?**
Sí. Establece `allowRemoteEndpoint: true` y apunta `endpoint` a tu host interno de confianza en `cordis.patch.yml`.

## Ecosistema e interoperabilidad

`dsh-phocinae` forma parte de la familia de plugins PerryLink DeepSeek Harness y complementa plugins de aislamiento, auditoría de instalación y libros de políticas para defensa en profundidad. Consulta [docs/family.md](docs/family.md) para ver el catálogo completo de plugins PerryLink.

## Desarrollo y licencia

```bash
npm install
npm test
```

Licenciado bajo [Apache-2.0](LICENSE). El modelo [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1) es un proyecto independiente regido por su propia licencia original.

<!-- automd:footer -->
