---
description: Planner prépare, Builder exécute
---
Use the subagent tool with the chain parameter:

1. First, use the "planner" agent to create a detailed implementation plan for: $@
2. Then, use the "builder" agent to execute the plan from the previous step using {previous}

Execute this as a chain, passing output between steps via {previous}.
