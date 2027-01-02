# dsh-phocinae

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**Couche de décision locale non générative et barrière de sécurité pré-exécution pour DeepSeek Harness — propulsée par `phocinae-server` (`Phocinae-Largha-150M-v1`) avec confiance calibrée.**

![dsh-phocinae enregistré dans l'interface web de DeepSeek Harness](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

DSH `>=0.4.0-rc.1 <0.5.0-0` (aligné sur le mode PTC `0.4.1-alpha.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`

> Téléchargements npm cumulés : **5,487** (du 2026-10-08 au 2026-12-21 ; comptage brut npm incl. CI/miroirs/bots)

## Présentation

`dsh-phocinae` intègre une couche de décision locale rapide et non générative dans DeepSeek Harness (DSH), adossée à `phocinae-server` et au modèle `Phocinae-Largha-150M-v1`. Au lieu d'interroger un LLM génératif, il retourne des réponses structurées oui/non, choix unique ou note de 2–10 avec un score de confiance calibré.

Le plugin expose deux outils (`phocinae_ask` et `phocinae_gate`) ainsi qu'un hook automatique `tools/pre-execute` qui traduit les verdicts en `allow`, `ask` ou `deny` et bascule vers `ask` en cas de faible confiance ou de serveur inaccessible.

## Démarrage rapide

> **Important (`failMode: closed` par défaut)** : ce plugin nécessite un serveur local `phocinae-server` actif (`127.0.0.1:8155`). Avec `gate.enabled: true` et `failMode: closed`, **si le serveur n'est pas lancé, chaque appel d'outil expire et demande une confirmation manuelle (`ask`)**. Définissez `gate.mode: off` pendant vos tests si besoin.

1. Démarrez `phocinae-server` localement (`127.0.0.1:8155/v1/systemone`) avec `Phocinae-Largha-150M-v1`.
2. Installez le plugin dans votre profil DeepSeek Harness :

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. Ajustez si besoin `cordis.patch.yml` (exemples complets dans [docs/configuration.md](docs/configuration.md)) :

```yaml
plugins:
  perrylink-phocinae:
    endpoint: 127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. Après redémarrage du profil, testez `phocinae_ask` sur une commande en lecture seule.

### Installer depuis DSH Desktop Market

Tous les plugins PerryLink peuvent être parcourus dans DSH Desktop Market via **Market → Sources → Add Source** en ajoutant `catalog-source.json`.

## Capacités principales

- **Décisions structurées par lots (`phocinae_ask`)** : évalue oui/non, choix unique et notation 2–10 avec confiance calibrée et `permuteChoice` optionnel.
- **Barrière automatique `tools/pre-execute`** : filtre les appels en mode `harm` par défaut (rappel destructif de 0.97) vers `allow`, `ask` ou `deny`.
- **Modes configurables et fail-closed** : prend en charge `harm`, `tri-state`, `noul` et `off` ; sous `failMode: closed`, toute panne revient à `ask`.
- **Escalade par confiance** : marque `escalate` sous `escalateAt` (`0.6`) ou `gate.minConfidence` (`0.45`).
- **Journal d'audit intégré** : `gate.audit: true` enregistre verdicts, confiances et règles appliquées.

## Fonctionnement

![Flux de décision et barrière pré-exécution de dsh-phocinae](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **Interception ou invocation** : l'agent appelle `phocinae_ask` / `phocinae_gate`, ou DSH déclenche `tools/pre-execute`.
2. **Inférence locale non générative** : le contexte tronqué à `maxStateChars` (`4096`) est envoyé à `phocinae-server` dans la limite `timeoutMs` (`3000` ms).
3. **Verdict et audit** : `gate.mode`, `gate.threshold` (`0.8`), `gate.minConfidence` et `gate.riskyDecision` (`deny`) produisent la décision et l'entrée d'audit.

## Commandes, outils et interface

Deux outils agent et un hook automatique sont fournis :

| Surface | Nom | Rôle |
| --- | --- | --- |
| Outil agent | `phocinae_ask` | Exécute des évaluations oui/non, choix unique ou 2–10 avec confiance calibrée |
| Outil agent | `phocinae_gate` | Pré-évalue explicitement le risque d'une action ou d'un appel d'outil |
| Hook de cycle de vie | `tools/pre-execute` | Évalue automatiquement les outils correspondant à `gate.tools` (`['*']`) en `allow` / `ask` / `deny` |

Voir [docs/configuration.md](docs/configuration.md) pour les schémas complets.

## Configuration

Les paramètres se configurent dans `cordis.patch.yml` (voir [docs/configuration.md](docs/configuration.md)) :

- **Point de terminaison et inférence** : `endpoint` (`127.0.0.1:8155/v1/systemone`), `allowRemoteEndpoint` (`false`), `model` (`Phocinae-Largha-150M-v1`), `timeoutMs` (`3000`), `escalateAt` (`0.6`), `maxStateChars` (`4096`), `permuteChoice` (`false`).
- **Barrière pré-exécution (`gate.*`)** : `gate.enabled` (`true`), `gate.mode` (`harm`), `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), `gate.tools` (`['*']`), `gate.failMode` (`closed`), `gate.riskyDecision` (`deny`), `gate.audit` (`true`).

## Limites de sécurité, permissions et restrictions connues

- **Boucle locale imposée par défaut** : seuls les hôtes loopback sont autorisés sauf si `allowRemoteEndpoint: true`.
- **Sécurité fail-closed** : avec `gate.failMode: closed`, un serveur indisponible renvoie `ask`.
- **Rappel selon le mode** : le rappel sur actions destructives est de `0.97` en `harm`, `0.74` en `tri-state` et `0.00` en `noul` ; gardez `harm` en production.
- **Exécutable externe** : `phocinae-server` et `Phocinae-Largha-150M-v1` sont maintenus séparément du paquet npm.

## Compatibilité

- **DeepSeek Harness** : `>=0.4.0-rc.1 <0.5.0-0` (mode PTC `0.4.1-alpha.1`)
- **Node.js** : `^24.22.3 || >=26.13.1`
- **Cordis ID** : `perrylink-phocinae`
- **Moteur d'inférence** : `phocinae-server` local (`/v1/systemone`, `Phocinae-Largha-150M-v1`)

## Extensions et usage avancé

- **Filtrage ciblé** : restreignez `gate.tools` aux outils à risque pour éviter la latence en lecture seule.
- **Réduction du biais de position** : activez `permuteChoice: true` pour les choix uniques critiques.
- **Déploiement progressif** : utilisez `gate.riskyDecision: ask` le temps d'auditer, puis passez à `deny`.

## FAQ

**Que se passe-t-il si `phocinae-server` est arrêté ?**
Les requêtes expirent après `timeoutMs` (3 secondes par défaut) et `failMode: closed` bascule sur `ask`.

**Pourquoi `harm` est-il le mode par défaut ?**
Il atteint un rappel de `0.97` contre `0.74` pour `tri-state` et `0.00` pour `noul`.

**Puis-je héberger `phocinae-server` sur un GPU du réseau local ?**
Oui, activez `allowRemoteEndpoint: true` et pointez `endpoint` vers votre serveur interne dans `cordis.patch.yml`.

## Écosystème et interopérabilité

`dsh-phocinae` appartient à la famille PerryLink pour DeepSeek Harness. Catalogue complet dans [docs/family.md](docs/family.md).

## Développement et licence

```bash
npm install
npm test
```

Sous licence [Apache-2.0](LICENSE). Le modèle `Phocinae-Largha-150M-v1` relève de sa propre licence en amont.
