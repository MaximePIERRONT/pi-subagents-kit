# Détail des agents

## planner

Rôle : analyser et produire un plan exécutable sans modifier le code.

- modèle : `openai-codex/gpt-5.5`
- outils : `read`, `grep`, `find`, `ls`
- garantie principale : pas de modification

## builder

Rôle : exécuter le plan avec le moins de changements nécessaires.

- modèle : `openai-codex/gpt-5.1-codex-mini`
- outils : tous les outils par défaut de pi
- usage : implémentation et modifications de code

## reviewer

Rôle : évaluer la qualité des changements.

Axes de review :

- clean code
- architecture hexagonale
- séparation des responsabilités
- TDD
- BDD
- couverture utile
- testabilité
- lisibilité et maintenabilité

- modèle : `openai-codex/gpt-5.5`
- outils : `read`, `grep`, `find`, `ls`, `bash`
- garantie principale : review uniquement, aucune modification

## Workflow de validation humaine

Le prompt `implement-review-feedback-commit.md` orchestre un flux où :

1. `planner` planifie
2. `builder` implémente
3. `reviewer` relit
4. l'utilisateur donne son avis sur la review
5. `builder` finalise en tenant compte de la review retenue et de l'avis utilisateur
6. l'utilisateur valide les changements git
7. pi commit uniquement après validation explicite

## Workflow strict via extension

L'extension `strict-review-commit.ts` fournit une version plus robuste via la commande :

```text
/implement-review-commit-strict <demande>
```

Elle ajoute des garde-fous techniques :

- blocage de `git add` et `git commit` côté agent pendant le workflow
- collecte interactive de ton avis sur la review
- validation git finale obligatoire
- commit effectué par l'extension elle-même
