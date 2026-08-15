/**
 * pi-opencode-go-limits
 *
 * Shows the OpenCode Go monthly usage limit for the currently selected model in
 * the footer status line (next to the token/cost stats):
 *
 *     ◈ $60/mo
 *
 * Values come from https://opencode.ai/docs/go/ (go.mdx). Embedded baseline
 * data is used immediately, then refreshed in the background from the live docs
 * with an on-disk cache (TTL-based periodic refetch, see mdx.ts).
 *
 * Configure with `/go-status`.
 */
import type { Model } from "@earendil-works/pi-ai";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { createLimitsStore, type GoModelLimits, type LimitsStore } from "./limits.js";
import { applyCachedLimits, readCachedLimits, refreshLimits } from "./mdx.js";
import { defaultGoStatusItems, readGoStatusItems, writeGoStatusItems, type GoStatusItems } from "./settings.js";

const PROVIDER_NAME = "opencode-go";
const STATUS_KEY = "opencode-go";
const GLYPH = "◈";

function isGoModel(model: Model<any> | undefined): model is Model<any> {
	return model?.provider === PROVIDER_NAME;
}

/** Render the monthly usage limit, or "" when the model has no known limit. */
function monthlyStatusText(limits: GoModelLimits, theme: ExtensionContext["ui"]["theme"]): string {
	const monthly = limits.monthlyUsage;
	if (typeof monthly !== "number" || monthly <= 0) return "";
	return `${theme.fg("accent", GLYPH)} $${monthly}/mo`;
}

function renderStatus(ctx: ExtensionContext, store: LimitsStore, model: Model<any> | undefined): void {
	if (!isGoModel(model) || !readGoStatusItems().monthly) {
		ctx.ui.setStatus(STATUS_KEY, undefined);
		return;
	}
	const limits = store.get(model.id);
	const text = limits ? monthlyStatusText(limits, ctx.ui.theme) : "";
	ctx.ui.setStatus(STATUS_KEY, text || undefined);
}

export default function (pi: ExtensionAPI) {
	const store = createLimitsStore();

	// Synchronously apply the last persisted cache so the very first render is
	// accurate even when the docs cannot be fetched (offline).
	const cached = readCachedLimits();
	if (cached) applyCachedLimits(store, cached.payload);

	const render = (ctx: ExtensionContext, model: Model<any> | undefined = ctx.model): void => {
		renderStatus(ctx, store, model);
	};

	function refreshInBackground(ctx: ExtensionContext): void {
		if (!ctx.hasUI) return;
		const models = ctx.modelRegistry.getAll();
		void refreshLimits(store, models)
			.then(() => render(ctx))
			.catch(() => undefined);
	}

	pi.on("session_start", (_event, ctx) => {
		render(ctx);
		refreshInBackground(ctx);
	});

	pi.on("model_select", (event, ctx) => {
		render(ctx, event.model);
	});

	pi.registerCommand("go-status", {
		description: "Configure the OpenCode Go footer status (monthly usage limit)",
		handler: async (args, ctx) => {
			if (!args.trim()) {
				if (!ctx.hasUI) {
					ctx.ui.notify(statusItemsSummary(readGoStatusItems()), "info");
					return;
				}
				const changed = await configureStatusItems(ctx);
				if (changed) render(ctx, ctx.model);
				return;
			}

			const result = updateStatusItems(args);
			ctx.ui.notify(result.message, "info");
			if (result.kind === "changed") render(ctx, ctx.model);
		},
	});
}

// ---------------------------------------------------------------------------
// /go-status command
// ---------------------------------------------------------------------------

async function configureStatusItems(ctx: ExtensionContext): Promise<boolean> {
	const initial = readGoStatusItems();
	let draft: GoStatusItems = { ...initial };

	for (;;) {
		const monthlyOption = `Monthly limit: ${onOff(draft.monthly)}`;
		const resetOption = "Reset to defaults";
		const saveOption = "Save changes";
		const cancelOption = "Cancel";

		const choice = await ctx.ui.select("OpenCode Go status settings", [
			monthlyOption,
			resetOption,
			saveOption,
			cancelOption,
		]);

		if (choice === undefined || choice === cancelOption) {
			ctx.ui.notify("OpenCode Go status settings unchanged", "info");
			return false;
		}
		if (choice === monthlyOption) {
			draft = { ...draft, monthly: !draft.monthly };
			continue;
		}
		if (choice === resetOption) {
			draft = defaultGoStatusItems();
			continue;
		}
		if (choice === saveOption) {
			if (sameStatusItems(initial, draft)) {
				ctx.ui.notify(`OpenCode Go status unchanged. ${statusItemsSummary(draft)}`, "info");
				return false;
			}

			const ok = await ctx.ui.confirm("Save OpenCode Go status settings?", statusItemsSummary(draft));
			if (!ok) {
				ctx.ui.notify("OpenCode Go status settings unchanged", "info");
				return false;
			}

			writeGoStatusItems(draft);
			ctx.ui.notify(`OpenCode Go status updated. ${statusItemsSummary(draft)}`, "info");
			return true;
		}
	}
}

type StatusItemsUpdate =
	{ kind: "changed"; message: string } | { kind: "unchanged"; message: string } | { kind: "invalid"; message: string };

function updateStatusItems(args: string): StatusItemsUpdate {
	const tokens = args.trim().split(/\s+/).filter(Boolean);
	if (tokens.length === 0) {
		return { kind: "unchanged", message: statusItemsSummary(readGoStatusItems()) };
	}
	if (tokens.length === 1 && tokens[0] === "reset") {
		const previous = readGoStatusItems();
		const items = defaultGoStatusItems();
		if (sameStatusItems(previous, items)) {
			return { kind: "unchanged", message: `OpenCode Go status unchanged. ${statusItemsSummary(items)}` };
		}
		writeGoStatusItems(items);
		return { kind: "changed", message: `OpenCode Go status reset. ${statusItemsSummary(items)}` };
	}
	if (tokens.length !== 2) {
		return { kind: "invalid", message: "Usage: /go-status [monthly true|false | reset]" };
	}

	const [key, rawValue] = tokens;
	if (key !== "monthly" || (rawValue !== "true" && rawValue !== "false")) {
		return { kind: "invalid", message: "Usage: /go-status [monthly true|false | reset]" };
	}

	const previous = readGoStatusItems();
	const items: GoStatusItems = { ...previous, monthly: rawValue === "true" };
	if (sameStatusItems(previous, items)) {
		return { kind: "unchanged", message: `OpenCode Go status unchanged. ${statusItemsSummary(items)}` };
	}
	writeGoStatusItems(items);
	return { kind: "changed", message: `OpenCode Go status updated. ${statusItemsSummary(items)}` };
}

function onOff(value: boolean): "on" | "off" {
	return value ? "on" : "off";
}

function sameStatusItems(a: GoStatusItems, b: GoStatusItems): boolean {
	return a.monthly === b.monthly;
}

function statusItemsSummary(items: GoStatusItems): string {
	return `monthly=${items.monthly}`;
}
