---
description: Planner -> Builder -> Reviewer -> avis utilisateur -> Builder final -> validation git -> commit
---
Follow this workflow strictly for: $@

1. Use the `subagent` tool in chain mode with these steps:
   - `planner` creates a detailed plan for: $@
   - `builder` implements the plan using {previous}
   - `reviewer` reviews the implementation using {previous}

2. After the review is finished, STOP and ask the user for feedback on the review.
   - Summarize the review first.
   - Ask what the user agrees with, disagrees with, or wants to change.
   - Do not continue until the user has given feedback.

3. Once the user has answered, use the `subagent` tool again in chain mode:
   - `builder` applies the accepted review remarks and the user's feedback
   - the same `builder` must also verify that the final result still fully satisfies the original planner intent

4. Then inspect git changes before any commit:
   - run git status
   - run git diff --stat
   - optionally inspect relevant diffs in more detail

5. STOP again and ask the user for final git approval.
   - Show a concise summary of changed files
   - Ask explicitly whether to commit now
   - If the user refuses, stop without committing

6. If and only if the user approves, commit the changes.
   - stage the relevant files
   - create a clear commit message in English
   - run git commit
   - then report the commit hash and summary

Important rules:
- Never commit without explicit user approval in the same conversation.
- The first stop is for feedback on the review.
- The second stop is for git approval before commit.
- Keep the user in control between phases.
