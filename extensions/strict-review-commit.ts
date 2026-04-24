import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";

type WorkflowPhase =
	| "idle"
	| "initial-running"
	| "awaiting-feedback"
	| "final-builder-running"
	| "awaiting-git-approval";

interface WorkflowState {
	active: boolean;
	phase: WorkflowPhase;
	request: string;
	feedback?: string;
}

interface ExecResult {
	stdout: string;
	stderr: string;
	code: number;
	killed?: boolean;
}

function defaultCommitMessage(request: string): string {
	const cleaned = request.replace(/\s+/g, " ").trim();
	const short = cleaned.length > 60 ? `${cleaned.slice(0, 60).trim()}...` : cleaned;
	return `feat: ${short || "apply requested changes"}`;
}

async function gitExec(pi: ExtensionAPI, cwd: string, args: string[]): Promise<ExecResult> {
	return pi.exec("git", args, { cwd, timeout: 10000 });
}

async function getGitApprovalSummary(pi: ExtensionAPI, cwd: string): Promise<string> {
	const [status, diffStat, cachedDiffStat] = await Promise.all([
		gitExec(pi, cwd, ["status", "--short", "--branch"]),
		gitExec(pi, cwd, ["diff", "--stat"]),
		gitExec(pi, cwd, ["diff", "--cached", "--stat"]),
	]);

	if (status.code !== 0) {
		throw new Error(status.stderr || "Not a git repository or git status failed.");
	}

	const sections = ["## Git Status", status.stdout.trim() || "(clean)"];
	if (diffStat.stdout.trim()) {
		sections.push("## Unstaged Diff Stat", diffStat.stdout.trim());
	}
	if (cachedDiffStat.stdout.trim()) {
		sections.push("## Staged Diff Stat", cachedDiffStat.stdout.trim());
	}
	return sections.join("\n\n");
}

async function createCommit(pi: ExtensionAPI, cwd: string, message: string): Promise<{ hash: string; summary: string }> {
	const add = await gitExec(pi, cwd, ["add", "-A"]);
	if (add.code !== 0) throw new Error(add.stderr || "git add failed");

	const commit = await gitExec(pi, cwd, ["commit", "-m", message]);
	if (commit.code !== 0) throw new Error(commit.stderr || commit.stdout || "git commit failed");

	const log = await gitExec(pi, cwd, ["log", "-1", "--pretty=format:%h %s"]);
	if (log.code !== 0) throw new Error(log.stderr || "git log failed after commit");
	const line = log.stdout.trim();
	const space = line.indexOf(" ");
	return {
		hash: space === -1 ? line : line.slice(0, space),
		summary: space === -1 ? "" : line.slice(space + 1),
	};
}

export default function (pi: ExtensionAPI) {
	const state: WorkflowState = {
		active: false,
		phase: "idle",
		request: "",
	};

	const reset = (ctx?: ExtensionContext) => {
		state.active = false;
		state.phase = "idle";
		state.request = "";
		state.feedback = undefined;
		if (ctx?.hasUI) {
			ctx.ui.setStatus("strict-workflow", undefined);
			ctx.ui.setWidget("strict-workflow", undefined);
		}
	};

	const setStatus = (ctx: ExtensionContext, text: string, lines?: string[]) => {
		if (!ctx.hasUI) return;
		ctx.ui.setStatus("strict-workflow", ctx.ui.theme.fg("accent", text));
		ctx.ui.setWidget("strict-workflow", lines);
	};

	const renderPhase = (ctx: ExtensionContext) => {
		if (!ctx.hasUI || !state.active) return;
		const lines = [ctx.ui.theme.fg("accent", "Strict workflow")];
		lines.push(ctx.ui.theme.fg("dim", `Request: ${state.request}`));
		const labels: Record<WorkflowPhase, string> = {
			idle: "idle",
			"initial-running": "planner → builder → reviewer",
			"awaiting-feedback": "waiting for your review feedback",
			"final-builder-running": "final builder pass",
			"awaiting-git-approval": "waiting for git approval",
		};
		lines.push(ctx.ui.theme.fg("toolTitle", `Phase: ${labels[state.phase]}`));
		if (state.feedback) lines.push(ctx.ui.theme.fg("dim", `Feedback: ${state.feedback}`));
		setStatus(ctx, `workflow · ${labels[state.phase]}`, lines);
	};

	async function askForReviewFeedback(ctx: ExtensionContext) {
		state.phase = "awaiting-feedback";
		renderPhase(ctx);
		const feedback = await ctx.ui.editor(
			"Ton avis sur la review",
			"Ce que j'accepte de la review :\n- \n\nCe que je refuse ou nuance :\n- \n\nAutres ajustements demandés :\n- ",
		);
		if (feedback === undefined) {
			pi.sendMessage(
				{
					customType: "strict-workflow-cancelled",
					content: "Workflow strict annulé après la review : aucun ajustement final ni commit n'a été lancé.",
					display: true,
				},
				{ triggerTurn: false },
			);
			reset(ctx);
			return;
		}

		state.feedback = feedback.trim() || "Aucun commentaire additionnel. Applique seulement les remarques de review pertinentes.";
		state.phase = "final-builder-running";
		renderPhase(ctx);
		pi.sendUserMessage(`Continue the strict workflow for the original request: ${state.request}\n\nUser feedback on the review:\n${state.feedback}\n\nNow use the subagent tool with a single builder step to:\n1. apply the accepted review remarks and user feedback\n2. verify that the final result still fully satisfies the original planner intent\n3. stop after implementation and summarize the final code changes clearly\n\nDo NOT commit. Do NOT ask for git approval yourself. Stop after the final builder pass.`);
	}

	async function askForGitApproval(ctx: ExtensionContext) {
		state.phase = "awaiting-git-approval";
		renderPhase(ctx);
		let summary: string;
		try {
			summary = await getGitApprovalSummary(pi, ctx.cwd);
		} catch (error) {
			pi.sendMessage(
				{
					customType: "strict-workflow-git-error",
					content: `Impossible de préparer la validation git : ${(error as Error).message}`,
					display: true,
				},
				{ triggerTurn: false },
			);
			reset(ctx);
			return;
		}

		pi.sendMessage(
			{
				customType: "strict-workflow-git-summary",
				content: summary,
				display: true,
			},
			{ triggerTurn: false },
		);

		const ok = await ctx.ui.confirm(
			"Validation git finale",
			"Les changements git ont été résumés dans la conversation. Veux-tu que je crée le commit maintenant ?",
		);
		if (!ok) {
			pi.sendMessage(
				{
					customType: "strict-workflow-no-commit",
					content: "Commit refusé par l'utilisateur. Les changements restent présents dans git sans commit.",
					display: true,
				},
				{ triggerTurn: false },
			);
			reset(ctx);
			return;
		}

		const commitMessage = await ctx.ui.editor("Message de commit", defaultCommitMessage(state.request));
		if (commitMessage === undefined || !commitMessage.trim()) {
			pi.sendMessage(
				{
					customType: "strict-workflow-no-commit",
					content: "Commit annulé : aucun message de commit valide fourni.",
					display: true,
				},
				{ triggerTurn: false },
			);
			reset(ctx);
			return;
		}

		try {
			const commit = await createCommit(pi, ctx.cwd, commitMessage.trim());
			pi.sendMessage(
				{
					customType: "strict-workflow-commit-done",
					content: `Commit created: ${commit.hash} ${commit.summary}`,
					display: true,
				},
				{ triggerTurn: false },
			);
			if (ctx.hasUI) ctx.ui.notify(`Commit created: ${commit.hash}`, "success");
		} catch (error) {
			pi.sendMessage(
				{
					customType: "strict-workflow-commit-error",
					content: `Commit failed: ${(error as Error).message}`,
					display: true,
				},
				{ triggerTurn: false },
			);
			if (ctx.hasUI) ctx.ui.notify(`Commit failed: ${(error as Error).message}`, "error");
		}
		reset(ctx);
	}

	pi.registerCommand("implement-review-commit-strict", {
		description: "Planner -> Builder -> Reviewer -> feedback user -> Builder final -> git approval -> commit",
		handler: async (args, ctx) => {
			const request = args.trim();
			if (!request) {
				ctx.ui.notify("Usage: /implement-review-commit-strict <demande>", "warning");
				return;
			}
			if (!ctx.isIdle()) {
				ctx.ui.notify("Agent occupé. Attends la fin avant de lancer le workflow strict.", "warning");
				return;
			}
			if (state.active) {
				ctx.ui.notify("Un workflow strict est déjà en cours.", "warning");
				return;
			}

			state.active = true;
			state.phase = "initial-running";
			state.request = request;
			state.feedback = undefined;
			renderPhase(ctx);

			pi.sendUserMessage(`Start the strict implementation workflow for: ${request}\n\nUse the subagent tool in chain mode with exactly these steps:\n1. planner creates a detailed implementation plan\n2. builder implements that plan\n3. reviewer reviews the resulting implementation for clean code, hexagonal architecture, TDD, BDD and useful coverage\n\nAfter the reviewer is done, STOP. Summarize the review clearly and do NOT continue to any final builder pass, git approval or commit. Those next steps are handled separately.`);
		},
	});

	pi.registerCommand("strict-workflow-abort", {
		description: "Abort the current strict workflow",
		handler: async (_args, ctx) => {
			if (!state.active) {
				ctx.ui.notify("Aucun workflow strict en cours.", "info");
				return;
			}
			reset(ctx);
			ctx.ui.notify("Workflow strict annulé.", "warning");
		},
	});

	pi.on("agent_end", async (_event, ctx) => {
		if (!state.active) return;
		if (state.phase === "initial-running") {
			await askForReviewFeedback(ctx);
			return;
		}
		if (state.phase === "final-builder-running") {
			await askForGitApproval(ctx);
		}
	});

	pi.on("tool_call", async (event) => {
		if (!state.active) return;
		if (event.toolName !== "bash") return;
		const command = String(event.input.command ?? "");
		if (/\bgit\s+commit\b/.test(command) || /\bgit\s+add\b/.test(command)) {
			return {
				block: true,
				reason: "Git add/commit est bloqué pendant le workflow strict. La phase finale est gérée uniquement après validation explicite de l'utilisateur.",
			};
		}
	});

	pi.on("session_start", async (_event, ctx) => {
		reset(ctx);
	});

	pi.on("session_shutdown", async (_event, ctx) => {
		reset(ctx);
	});
};
