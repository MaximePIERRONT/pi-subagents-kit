import * as path from "node:path";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

function normalizePath(baseDir: string, targetPath: string): string {
	return path.resolve(baseDir, targetPath);
}

function isWithin(baseDir: string, targetPath: string): boolean {
	const base = path.resolve(baseDir);
	const target = normalizePath(baseDir, targetPath);
	return target === base || target.startsWith(base + path.sep);
}

function findEscapingPath(command: string): string | null {
	const absoluteMatches = command.match(/(?:^|\s)(~\/[^\s"']+|\/[^\s"']+|\.\.\/[^\s"']*|\.\.)(?=\s|$)/g) ?? [];
	for (const raw of absoluteMatches) {
		const candidate = raw.trim();
		if (candidate === ".." || candidate.startsWith("../") || candidate.startsWith("/") || candidate.startsWith("~/")) {
			return candidate;
		}
	}
	return null;
}

export default function (pi: ExtensionAPI) {
	pi.on("tool_call", async (event, ctx) => {
		const baseDir = ctx.cwd;

		if (["read", "write", "edit", "find", "grep", "ls"].includes(event.toolName)) {
			const rawPath = typeof event.input.path === "string" ? event.input.path : ".";
			if (!isWithin(baseDir, rawPath)) {
				if (ctx.hasUI) {
					const ok = await ctx.ui.confirm(
						"Sortie du projet détectée",
						`L'outil ${event.toolName} veut accéder à : ${rawPath}\n\nProjet autorisé : ${baseDir}\n\nAutoriser cette sortie du projet ?`,
					);
					if (!ok) {
						return {
							block: true,
							reason: `Accès refusé hors projet : ${rawPath}. Le projet racine autorisé est ${baseDir}.`,
						};
					}
				} else {
					return {
						block: true,
						reason: `Accès refusé hors projet : ${rawPath}. Le projet racine autorisé est ${baseDir}.`,
					};
				}
			}
		}

		if (event.toolName === "bash") {
			const command = String(event.input.command ?? "");
			const suspiciousPath = findEscapingPath(command);
			if (suspiciousPath) {
				if (ctx.hasUI) {
					const ok = await ctx.ui.confirm(
						"Commande bash potentiellement hors projet",
						`Commande : ${command}\n\nChemin détecté : ${suspiciousPath}\nProjet autorisé : ${baseDir}\n\nAutoriser cette commande ?`,
					);
					if (!ok) {
						return {
							block: true,
							reason: `Commande bash bloquée car elle semble sortir du projet (${suspiciousPath}).`,
						};
					}
				} else {
					return {
						block: true,
						reason: `Commande bash bloquée car elle semble sortir du projet (${suspiciousPath}).`,
					};
				}
			}
		}

		return undefined;
	});
}
