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
