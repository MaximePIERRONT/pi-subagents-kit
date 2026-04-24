import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";

type ResultLike = {
	agent?: string;
	task?: string;
	exitCode?: number;
	step?: number;
	stopReason?: string;
};

type DetailsLike = {
	mode?: "single" | "parallel" | "chain";
	results?: ResultLike[];
};

function toDetails(value: unknown): DetailsLike | null {
	if (!value || typeof value !== "object") return null;
	const details = value as { details?: unknown };
	if (!details.details || typeof details.details !== "object") return null;
	const typed = details.details as DetailsLike;
	if (!Array.isArray(typed.results)) return null;
	return typed;
}

function renderTracker(ctx: ExtensionContext, details: DetailsLike | null): string[] | undefined {
	if (!details || !details.results || details.results.length === 0) return undefined;
	const theme = ctx.ui.theme;
	const title =
		details.mode === "chain"
			? `Subagents · chain`
			: details.mode === "parallel"
				? `Subagents · parallel`
				: `Subagent`;
	const lines = [theme.fg("accent", title)];

	for (const [index, result] of details.results.entries()) {
		const exitCode = result.exitCode;
		const icon =
			exitCode === -1
				? theme.fg("warning", "⏳")
				: exitCode === 0
					? theme.fg("success", "✓")
					: theme.fg("error", "✗");
		const label = result.step ? `${result.step}. ${result.agent ?? `agent-${index + 1}`}` : (result.agent ?? `agent-${index + 1}`);
		const task = (result.task ?? "").replace(/\s+/g, " ").trim();
		const preview = task.length > 72 ? `${task.slice(0, 72)}...` : task;
		const suffix = result.stopReason && exitCode !== -1 ? ` (${result.stopReason})` : "";
		lines.push(`${icon} ${theme.fg("toolTitle", label)}${theme.fg("dim", suffix)}`);
		if (preview) lines.push(`  ${theme.fg("dim", preview)}`);
	}

	return lines;
}

export default function (pi: ExtensionAPI) {
	let activeToolCallId: string | null = null;

	const clear = (ctx: ExtensionContext) => {
		ctx.ui.setWidget("subagent-tracker", undefined);
		ctx.ui.setStatus("subagent-tracker", undefined);
		activeToolCallId = null;
	};

	const update = (ctx: ExtensionContext, toolCallId: string, details: DetailsLike | null) => {
		if (!ctx.hasUI || !details) return;
		activeToolCallId = toolCallId;
		const lines = renderTracker(ctx, details);
		if (!lines) return;
		const running = details.results?.filter((r) => r.exitCode === -1).length ?? 0;
		const done = details.results?.filter((r) => r.exitCode !== -1).length ?? 0;
		ctx.ui.setWidget("subagent-tracker", lines);
		ctx.ui.setStatus(
			"subagent-tracker",
			ctx.ui.theme.fg("accent", `🤖 subagents ${done}/${details.results?.length ?? 0}`) +
				(running > 0 ? ctx.ui.theme.fg("dim", ` · ${running} running`) : ""),
		);
	};

	pi.on("tool_execution_start", async (event, ctx) => {
		if (event.toolName !== "subagent" || !ctx.hasUI) return;
		activeToolCallId = event.toolCallId;
		ctx.ui.setWidget("subagent-tracker", [ctx.ui.theme.fg("warning", "⏳ Subagents starting...")]);
		ctx.ui.setStatus("subagent-tracker", ctx.ui.theme.fg("accent", "🤖 subagents starting"));
	});

	pi.on("tool_execution_update", async (event, ctx) => {
		if (event.toolName !== "subagent") return;
		const details = toDetails(event.partialResult);
		update(ctx, event.toolCallId, details);
	});

	pi.on("tool_result", async (event, ctx) => {
		if (event.toolName !== "subagent") return;
		const details = toDetails({ details: event.details });
		update(ctx, event.toolCallId, details);
	});

	pi.on("tool_execution_end", async (event, ctx) => {
		if (event.toolName !== "subagent") return;
		const details = toDetails(event.result);
		update(ctx, event.toolCallId, details);
		setTimeout(() => {
			if (activeToolCallId === event.toolCallId) {
				ctx.ui.setStatus("subagent-tracker", ctx.ui.theme.fg("success", "🤖 subagents done"));
			}
		}, 0);
	});

	pi.on("agent_end", async (_event, ctx) => {
		if (activeToolCallId) clear(ctx);
	});

	pi.on("session_start", async (_event, ctx) => {
		clear(ctx);
	});

	pi.on("session_shutdown", async (_event, ctx) => {
		clear(ctx);
	});
	
	pi.registerCommand("subtasks", {
		description: "Show the live subagent tracker widget area if subagents are running",
		handler: async (_args, ctx) => {
			ctx.ui.notify("Le tracker des sous-agents s'affiche automatiquement pendant l'exécution.", "info");
		},
	});
}
