/**
 * OpenCode Go usage limits.
 *
 * Baseline data mirrored from the official docs:
 *   https://opencode.ai/docs/go/
 * (source: `packages/web/src/content/docs/go.mdx` in the anomalyco/opencode
 * repository, `dev` branch).
 *
 * This baseline is only a fallback for the very first run: at session start the
 * extension fetches the live docs page, parses the limit tables and merges the
 * latest values into the store. The merged result is cached on disk and
 * refreshed periodically (see mdx.ts).
 *
 * Baseline captured from go.mdx on 2026-08-15.
 */

/** Per-model usage limits as published in go.mdx. */
export interface GoModelLimits {
	/** Model id as used by pi / the Go API (e.g. "deepseek-v4-flash"). */
	id: string;
	/** Display names used in go.mdx, for refresh-time matching. */
	docNames: string[];
	/** Monthly usage included with this model, in USD ("Usage" column). */
	monthlyUsage?: number;
	/** Estimated requests per 5-hour window (typical usage patterns). */
	requestsPer5h?: number;
	/** Estimated requests per week. */
	requestsPerWeek?: number;
	/** Estimated requests per month. */
	requestsPerMonth?: number;
}

/** Dollar limits that apply to every Go subscription (go.mdx "Usage limits"). */
export const GO_SUBSCRIPTION_LIMITS = {
	/** 5 hour limit — $12 of usage. */
	per5h: 12,
	/** Weekly limit — $30 of usage. */
	perWeek: 30,
	/** Monthly limit — $60 of usage. */
	perMonth: 60,
} as const;

export const GO_MODEL_LIMITS: GoModelLimits[] = [
	// --- $15/month models (lower usage multiplier, see go.mdx) ---
	{
		id: "grok-4.5",
		docNames: ["Grok 4.5"],
		monthlyUsage: 15,
		requestsPer5h: 120,
		requestsPerWeek: 300,
		requestsPerMonth: 600,
	},
	{
		id: "gpt-5.6-luna",
		docNames: ["GPT 5.6 Luna"],
		monthlyUsage: 15,
		requestsPer5h: 2_050,
		requestsPerWeek: 5_100,
		requestsPerMonth: 10_250,
	},
	{
		id: "glm-5.3",
		docNames: ["GLM-5.3"],
		monthlyUsage: 15,
		requestsPer5h: 220,
		requestsPerWeek: 540,
		requestsPerMonth: 1_080,
	},
	{
		id: "kimi-k3",
		docNames: ["Kimi K3"],
		monthlyUsage: 15,
		requestsPer5h: 110,
		requestsPerWeek: 250,
		requestsPerMonth: 490,
	},
	{
		id: "mimo-v2.5-pro",
		docNames: ["MiMo-V2.5-Pro", "MiMo V2.5 Pro"],
		monthlyUsage: 15,
		requestsPer5h: 3_250,
		requestsPerWeek: 8_150,
		requestsPerMonth: 16_300,
	},
	{
		id: "qwen3.8-max",
		docNames: ["Qwen3.8 Max"],
		monthlyUsage: 15,
		requestsPer5h: 160,
		requestsPerWeek: 400,
		requestsPerMonth: 810,
	},
	{
		id: "deepseek-v4-pro",
		docNames: ["DeepSeek V4 Pro"],
		monthlyUsage: 15,
		requestsPer5h: 3_450,
		requestsPerWeek: 8_550,
		requestsPerMonth: 17_150,
	},
	// --- $60/month models ---
	{
		id: "glm-5.2",
		docNames: ["GLM-5.2"],
		monthlyUsage: 60,
		requestsPer5h: 880,
		requestsPerWeek: 2_150,
		requestsPerMonth: 4_300,
	},
	{
		id: "glm-5.1",
		docNames: ["GLM-5.1"],
		monthlyUsage: 60,
		requestsPer5h: 880,
		requestsPerWeek: 2_150,
		requestsPerMonth: 4_300,
	},
	{
		id: "kimi-k2.7-code",
		docNames: ["Kimi K2.7 Code"],
		monthlyUsage: 60,
		requestsPer5h: 1_350,
		requestsPerWeek: 3_380,
		requestsPerMonth: 6_750,
	},
	{
		id: "kimi-k2.6",
		docNames: ["Kimi K2.6"],
		monthlyUsage: 60,
		requestsPer5h: 1_150,
		requestsPerWeek: 2_880,
		requestsPerMonth: 5_750,
	},
	{
		id: "mimo-v2.5",
		docNames: ["MiMo-V2.5", "MiMo V2.5"],
		monthlyUsage: 60,
		requestsPer5h: 30_100,
		requestsPerWeek: 75_200,
		requestsPerMonth: 150_400,
	},
	{
		id: "minimax-m3",
		docNames: ["MiniMax M3"],
		monthlyUsage: 60,
		requestsPer5h: 3_200,
		requestsPerWeek: 8_000,
		requestsPerMonth: 16_000,
	},
	{
		id: "minimax-m2.7",
		docNames: ["MiniMax M2.7"],
		monthlyUsage: 60,
		requestsPer5h: 3_400,
		requestsPerWeek: 8_500,
		requestsPerMonth: 17_000,
	},
	// Listed in the go.mdx price table but not in the request-count table.
	{ id: "minimax-m2.5", docNames: ["MiniMax M2.5"], monthlyUsage: 60 },
	{
		id: "qwen3.7-max",
		docNames: ["Qwen3.7 Max"],
		monthlyUsage: 60,
		requestsPer5h: 340,
		requestsPerWeek: 840,
		requestsPerMonth: 1_690,
	},
	{
		id: "qwen3.7-plus",
		docNames: ["Qwen3.7 Plus"],
		monthlyUsage: 60,
		requestsPer5h: 4_300,
		requestsPerWeek: 10_800,
		requestsPerMonth: 21_600,
	},
	{
		id: "qwen3.6-plus",
		docNames: ["Qwen3.6 Plus"],
		monthlyUsage: 60,
		requestsPer5h: 3_300,
		requestsPerWeek: 8_200,
		requestsPerMonth: 16_300,
	},
	{
		id: "deepseek-v4-flash",
		docNames: ["DeepSeek V4 Flash"],
		monthlyUsage: 60,
		requestsPer5h: 31_650,
		requestsPerWeek: 79_050,
		requestsPerMonth: 158_150,
	},
	{
		id: "hy3",
		docNames: ["Hy3"],
		monthlyUsage: 60,
		requestsPer5h: 4_300,
		requestsPerWeek: 10_750,
		requestsPerMonth: 21_500,
	},
];

/** Normalize a model name for fuzzy matching between go.mdx and pi's catalog. */
export function normalizeModelName(name: string): string {
	return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export type GoModelLimitsPatch = Partial<
	Pick<GoModelLimits, "monthlyUsage" | "requestsPer5h" | "requestsPerWeek" | "requestsPerMonth">
>;

/**
 * In-memory table of per-model limits. Seeded with the embedded baseline, then
 * updated from the live go.mdx (via applyDoc / cache apply).
 */
export class LimitsStore {
	readonly byId = new Map<string, GoModelLimits>();

	constructor(initial: readonly GoModelLimits[] = GO_MODEL_LIMITS) {
		for (const limits of initial) {
			this.byId.set(limits.id, { ...limits, docNames: [...limits.docNames] });
		}
	}

	get(modelId: string): GoModelLimits | undefined {
		return this.byId.get(modelId);
	}

	/** Merge partial values into a model entry, creating the entry if unknown. */
	update(id: string, patch: GoModelLimitsPatch): void {
		const existing = this.byId.get(id);
		if (existing) {
			this.byId.set(id, { ...existing, ...patch });
			return;
		}
		this.byId.set(id, { id, docNames: [], ...patch });
	}

	entries(): GoModelLimits[] {
		return [...this.byId.values()];
	}
}

export function createLimitsStore(): LimitsStore {
	return new LimitsStore();
}
