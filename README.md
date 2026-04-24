# pi-subagents-kit

Kit de sous-agents pour pi avec trois rôles :

- `planner` : prépare un plan sans modifier le code
- `builder` : implémente le plan
- `reviewer` : relit selon clean code, architecture hexagonale, TDD, BDD et coverage

Le dépôt inclut aussi l'extension `subagent` et des prompts prêts à l'emploi.

## Contenu

- `extensions/subagent/` : extension pi qui permet d'exécuter des sous-agents
- `extensions/project-boundary.ts` : garde-fou pour limiter pi au projet courant
- `extensions/git-status.ts` : affiche la branche git et l'état du repo dans la barre de statut
- `extensions/subagent-tracker.ts` : affiche les sous-agents en cours comme sous-tâches live
- `agents/` : définitions des sous-agents
- `prompts/` : workflows utilisables dans pi
- `scripts/` : scripts d'installation pour une autre machine
- `docs/` : documentation détaillée

## Modèles configurés

- `planner` → `openai-codex/gpt-5.5`
- `builder` → `openai-codex/gpt-5.1-codex-mini`
- `reviewer` → `openai-codex/gpt-5.5`

## Installation rapide

### Installation globale utilisateur

```bash
bash scripts/install-user.sh
```

Cela installe les fichiers dans :

- `~/.pi/agent/extensions/subagent/`
- `~/.pi/agent/extensions/project-boundary.ts`
- `~/.pi/agent/extensions/git-status.ts`
- `~/.pi/agent/extensions/subagent-tracker.ts`
- `~/.pi/agent/agents/`
- `~/.pi/agent/prompts/`

Puis dans pi :

```text
/reload
```

### Installation locale au projet

Depuis un projet donné :

```bash
bash scripts/install-project.sh
```

Cela installe les fichiers dans :

- `.pi/extensions/subagent/`
- `.pi/extensions/project-boundary.ts`
- `.pi/extensions/git-status.ts`
- `.pi/extensions/subagent-tracker.ts`
- `.pi/agents/`
- `.pi/prompts/`

Puis dans pi, dans ce projet :

```text
/reload
```

## Commandes disponibles

- `/plan-only <demande>`
- `/plan-build <demande>`
- `/implement-review <demande>`
- `/implement-review-feedback-commit <demande>`

## Exemples

```text
/plan-only refactoriser le module auth
```

```text
/plan-build ajouter une validation sur les endpoints API
```

```text
/implement-review ajouter un use case pour exporter un rapport PDF
```

```text
/implement-review-feedback-commit ajouter un use case pour exporter un rapport PDF
```

## Importer sur une autre machine

1. cloner ce dépôt
2. installer pi
3. lancer `bash scripts/install-user.sh`
4. ouvrir pi
5. lancer `/reload`

Voir `docs/INSTALL.md` pour le détail.

## Barre de statut git

L'extension `git-status.ts` affiche dans l'interface :

- la branche courante
- le nombre de fichiers staged
- le nombre de fichiers modifiés non commités
- le nombre de fichiers non trackés
- les conflits éventuels
- le ahead/behind si disponible

Exemple visuel : ` main · ●2 · ✚3 · …1`

## Suivi live des sous-agents

L'extension `subagent-tracker.ts` affiche un widget pendant l'exécution du tool `subagent`.

Tu vois alors les sous-tâches en direct, par exemple :

- `planner`
- `builder`
- `reviewer`

avec leur état :

- `⏳` en cours
- `✓` terminé
- `✗` en erreur

Le widget apparaît automatiquement pendant `/plan-build` et `/implement-review`.

## Garde-fou projet

L'extension `project-boundary.ts` limite pi au dossier de démarrage (`ctx.cwd`) :

- accès autorisé dans le projet et ses sous-dossiers
- accès au-dessus ou à côté du projet : demande de confirmation
- en mode non interactif : accès hors projet bloqué

Pour `bash`, la détection est volontairement prudente : si la commande contient un chemin suspect comme `..`, `../`, `~/` ou un chemin absolu `/...`, pi demande confirmation.
