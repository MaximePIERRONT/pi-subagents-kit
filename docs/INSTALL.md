# Installation et import sur une autre machine

## Prérequis

- Node.js
- `@mariozechner/pi-coding-agent` installé
- un provider configuré dans pi avec les modèles :
  - `openai-codex/gpt-5.5`
  - `openai-codex/gpt-5.1-codex-mini`

Vérification :

```bash
pi --list-models
```

## Option 1 — installation globale utilisateur

Cette option rend les sous-agents disponibles dans tous tes projets.

### Étapes

```bash
git clone <URL_DU_REPO>
cd pi-subagents-kit
bash scripts/install-user.sh
```

Puis dans pi :

```text
/reload
```

### Fichiers installés

- `~/.pi/agent/extensions/subagent/index.ts`
- `~/.pi/agent/extensions/subagent/agents.ts`
- `~/.pi/agent/extensions/project-boundary.ts`
- `~/.pi/agent/extensions/git-status.ts`
- `~/.pi/agent/extensions/subagent-tracker.ts`
- `~/.pi/agent/extensions/strict-review-commit.ts`
- `~/.pi/agent/agents/planner.md`
- `~/.pi/agent/agents/builder.md`
- `~/.pi/agent/agents/reviewer.md`
- `~/.pi/agent/prompts/plan-only.md`
- `~/.pi/agent/prompts/plan-build.md`
- `~/.pi/agent/prompts/implement-review.md`
- `~/.pi/agent/prompts/implement-review-feedback-commit.md`

## Option 2 — installation locale à un projet

Cette option rend les sous-agents disponibles uniquement dans le dépôt courant.

### Étapes

```bash
git clone <URL_DU_REPO>
cd pi-subagents-kit
bash scripts/install-project.sh
```

Puis dans pi, depuis le projet cible :

```text
/reload
```

### Fichiers installés

- `.pi/extensions/subagent/index.ts`
- `.pi/extensions/subagent/agents.ts`
- `.pi/extensions/project-boundary.ts`
- `.pi/extensions/git-status.ts`
- `.pi/extensions/subagent-tracker.ts`
- `.pi/extensions/strict-review-commit.ts`
- `.pi/agents/planner.md`
- `.pi/agents/builder.md`
- `.pi/agents/reviewer.md`
- `.pi/prompts/plan-only.md`
- `.pi/prompts/plan-build.md`
- `.pi/prompts/implement-review.md`
- `.pi/prompts/implement-review-feedback-commit.md`

## Suivi live des sous-agents

L'extension `subagent-tracker.ts` affiche les sous-agents comme sous-tâches pendant l'exécution des workflows.

Exemple typique :

- `⏳ planner`
- `✓ builder`
- `⏳ reviewer`

Cela est particulièrement utile avec :

- `/plan-build`
- `/implement-review`

## Barre de statut git

L'extension `git-status.ts` affiche dans le footer :

- branche courante
- fichiers staged
- fichiers modifiés
- fichiers non trackés
- conflits
- ahead/behind si connu

Exemple : ` feature/auth · ●1 · ✚2 · …3`

## Garde-fou projet

L'extension `project-boundary.ts` limite pi au projet courant.

Comportement :

- lecture/écriture/recherche autorisées dans `ctx.cwd` et ses sous-dossiers
- si un outil tente d'accéder à un parent ou à un dossier voisin, pi demande confirmation
- en mode non interactif, l'accès hors projet est bloqué
- pour `bash`, une confirmation est demandée si la commande contient un chemin suspect (`..`, `../`, `~/`, `/...`)

## Utilisation

### Obtenir uniquement un plan

```text
/plan-only ajouter du rate limiting sur l'API
```

### Plan puis implémentation

```text
/plan-build ajouter du rate limiting sur l'API
```

### Plan, implémentation puis review qualité

```text
/implement-review ajouter du rate limiting sur l'API
```

### Plan, review, avis utilisateur, finalisation puis commit validé

```text
/implement-review-feedback-commit ajouter du rate limiting sur l'API
```

### Version stricte pilotée par extension

```text
/implement-review-commit-strict ajouter du rate limiting sur l'API
```

Commande d'annulation :

```text
/strict-workflow-abort
```

## Workflow strict

L'extension `strict-review-commit.ts` impose les règles suivantes :

- le premier cycle s'arrête après la review
- l'utilisateur donne son avis dans l'UI
- un builder final applique les remarques retenues
- l'extension produit ensuite un résumé git
- le commit est bloqué tant que l'utilisateur n'a pas validé
- l'extension exécute elle-même `git add -A` puis `git commit`

Cette approche est plus fiable que la simple version pilotée par prompt.

## Personnalisation

Les agents sont de simples fichiers Markdown.
Tu peux ajuster :

- le modèle dans le frontmatter `model:`
- les outils autorisés via `tools:`
- le prompt système de chaque agent

Exemple :

```md
---
name: builder
model: openai-codex/gpt-5.4-mini
---
```

## Mise à jour sur une autre machine

Après un `git pull`, relance simplement le script voulu :

```bash
bash scripts/install-user.sh
```

ou

```bash
bash scripts/install-project.sh
```

puis dans pi :

```text
/reload
```
