import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";

interface GitSummary {
	branch: string;
	ahead: number;
	behind: number;
	staged: number;
	modified: number;
	untracked: number;
	conflicts: number;
}

function parseBranchLine(line: string): Pick<GitSummary, "branch" | "ahead" | "behind"> {
	const branchPart = line.replace(/^##\s*/, "");
	const [head, meta] = branchPart.split("...");
	const branch = head.trim() || "detached";
	let ahead = 0;
	let behind = 0;
	const metaText = meta ?? "";
	const aheadMatch = metaText.match(/ahead (\d+)/);
	const behindMatch = metaText.match(/behind (\d+)/);
	if (aheadMatch) ahead = Number(aheadMatch[1]);
	if (behindMatch) behind = Number(behindMatch[1]);
	return { branch, ahead, behind };
}

function summarizePorcelain(output: string): GitSummary | null {
	const lines = output.split("\n").filter(Boolean);
	const branchLine = lines.find((line) => line.startsWith("## "));
	if (!branchLine) return null;

	const summary: GitSummary = {
		...parseBranchLine(branchLine),
		staged: 0,
		modified: 0,
		untracked: 0,
		conflicts: 0,
	};

	for (const line of lines) {
		if (line.startsWith("## ")) continue;
		if (line.startsWith("??")) {
			summary.untracked++;
			continue;
		}

		const x = line[0] ?? " ";
		const y = line[1] ?? " ";
		if (x === "U" || y === "U" || (x === "A" && y === "A") || (x === "D" && y === "D")) {
			summary.conflicts++;
			continue;
		}
		if (x !== " ") summary.staged++;
		if (y !== " ") summary.modified++;
	}

	return summary;
}

async function getGitSummary(pi: ExtensionAPI, cwd: string): Promise<GitSummary | null> {
	const result = await pi.exec("git", ["status", "--porcelain=v1", "--branch"], { cwd, timeout: 5000 });
	if (result.code !== 0) return null;
	return summarizePorcelain(result.stdout);
}

function renderStatus(ctx: ExtensionContext, summary: GitSummary | null): string | undefined {
	if (!summary) return undefined;
	const theme = ctx.ui.theme;
	const parts: string[] = [];
	parts.push(theme.fg("accent", ` ${summary.branch}`));
	if (summary.ahead > 0) parts.push(theme.fg("dim", `↑${summary.ahead}`));
	if (summary.behind > 0) parts.push(theme.fg("dim", `↓${summary.behind}`));
	if (summary.staged > 0) parts.push(theme.fg("success", `●${summary.staged}`));
	if (summary.modified > 0) parts.push(theme.fg("warning", `✚${summary.modified}`));
	if (summary.untracked > 0) parts.push(theme.fg("accent", `…${summary.untracked}`));
	if (summary.conflicts > 0) parts.push(theme.fg("error", `✖${summary.conflicts}`));
	return parts.join(theme.fg("dim", " · "));
}

export default function (pi: ExtensionAPI) {
	let refreshInFlight: Promise<void> | null = null;

	const refresh = async (ctx: ExtensionContext) => {
		if (!ctx.hasUI) return;
		if (refreshInFlight) return refreshInFlight;
		refreshInFlight = (async () => {
			try {
				const summary = await getGitSummary(pi, ctx.cwd);
				ctx.ui.setStatus("git", renderStatus(ctx, summary));
			} catch {
				ctx.ui.setStatus("git", undefined);
			} finally {
				refreshInFlight = null;
			}
		})();
		return refreshInFlight;
	};

	pi.on("session_start", async (_event, ctx) => {
		await refresh(ctx);
	});

	pi.on("session_before_switch", async (_event, ctx) => {
		ctx.ui.setStatus("git", undefined);
	});

	pi.on("agent_end", async (_event, ctx) => {
		await refresh(ctx);
	});

	pi.on("user_bash", async (_event, ctx) => {
		await refresh(ctx);
	});

	pi.on("tool_execution_end", async (event, ctx) => {
		if (["bash", "write", "edit"].includes(event.toolName)) {
			await refresh(ctx);
		}
	});
}
