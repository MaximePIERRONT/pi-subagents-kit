#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="$(pwd)/.pi"

mkdir -p "$TARGET/extensions/subagent" "$TARGET/agents" "$TARGET/prompts"

cp "$ROOT/extensions/subagent/index.ts" "$TARGET/extensions/subagent/index.ts"
cp "$ROOT/extensions/subagent/agents.ts" "$TARGET/extensions/subagent/agents.ts"
cp "$ROOT/extensions/project-boundary.ts" "$TARGET/extensions/project-boundary.ts"
cp "$ROOT/extensions/git-status.ts" "$TARGET/extensions/git-status.ts"
cp "$ROOT/extensions/subagent-tracker.ts" "$TARGET/extensions/subagent-tracker.ts"
cp "$ROOT/extensions/strict-review-commit.ts" "$TARGET/extensions/strict-review-commit.ts"
cp "$ROOT/agents/"*.md "$TARGET/agents/"
cp "$ROOT/prompts/"*.md "$TARGET/prompts/"

echo "Installed to $TARGET"
echo "Next step: open pi in this project and run /reload"
