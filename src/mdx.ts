/**
 * Fetch and parse the OpenCode Go docs page (go.mdx) to keep usage limits up to
 * date, and persist the merged result to a small on-disk cache that is refreshed
 * periodically (TTL-based) instead of being re-fetched on every session.
 *
 * Parsing strategy:
 * - The mdx contains two relevant markdown tables:
 *   1. Model | requests per 5 hour | requests per week | requests per month
 *   2. Model | Input | Output | Cached Read | Cached Write | Usage   ($/mo)
 * - Both tables are keyed by (possibly inconsistent) display names, so names are
 *   normalized (lowercase, non-alphanumerics stripped) and resolved to pi model
 *   ids via the embedded doc-name index first, then via pi's own model catalog
 *   names (parentheticals like "(2x usage)" stripped).
 */
import { getAgentDir } from "@earendil-works/pi-coding-agent";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as path from "node:path";
import { GO_MODEL_LIMITS, normalizeModelName, type GoModelLimitsPatch, type LimitsStore } from "./limits.js";

/** Raw source of the docs page (matches https://opencode.ai/docs/go/). */
export const GO_MDX_URL =
	"https://raw.githubusercontent.com/anomalyco/opencode/refs/heads/dev/packages/web/src/content/docs/go.mdx";

const FETCH_TIMEOUT_MS = 10_000;
/** How long a fetched/cached copy is considered fresh before refetching. */
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/** Partial per-model limits parsed from go.mdx, keyed by normalized name. */
export type DocModelPatch = GoModelLimitsPatch;

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

/** Parse go.mdx into a map of normalized model name -> partial limits. */
export function parseGoMdx(mdx: string): Map<string, DocModelPatch> {
	const result = new Map<string, DocModelPatch>();
	for (const table of extractTables(mdx)) {
		const rows = table.map(splitRow).filter((cells) => !isSeparatorRow(cells));
		if (rows.length === 0) continue;
		const header = rows[0]!.join(" ").toLowerCase();

		if (header.includes("requests per 5 hour")) {
			for (const cells of rows.slice(1)) {
				const name = cells[0];
				if (!name) continue;
				mergePatch(result, name, {
					requestsPer5h: parseNumber(cells[1]),
					requestsPerWeek: parseNumber(cells[2]),
					requestsPerMonth: parseNumber(cells[3]),
				});
			}
		} else if (header.includes("cached write") && header.includes("usage")) {
			for (const cells of rows.slice(1)) {
				const name = cells[0];
				if (!name) continue;
				mergePatch(result, name, { monthlyUsage: parseNumber(cells[5]) });
			}
		}
	}
	return result;
}

function mergePatch(target: Map<string, DocModelPatch>, name: string, patch: DocModelPatch): void {
	const key = normalizeModelName(stripParenthetical(name));
	if (!key) return;
	const existing = target.get(key);
	target.set(key, existing ? { ...existing, ...definedOnly(patch) } : definedOnly(patch));
}

function definedOnly(patch: DocModelPatch): DocModelPatch {
	const out: DocModelPatch = {};
	for (const [key, value] of Object.entries(patch) as Array<[keyof DocModelPatch, number | undefined]>) {
		if (value !== undefined) out[key] = value;
	}
	return out;
}

/** Split a markdown pipe-table row into cleaned cells. */
function splitRow(row: string): string[] {
	const parts = row.split("|");
	if (parts.at(-1)?.trim() === "") parts.pop();
	if (parts[0]?.trim() === "") parts.shift();
	return parts.map(cleanCell);
}

function cleanCell(cell: string): string {
	return cell
		.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // [text](url) -> text
		.replace(/[*_`]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

function isSeparatorRow(cells: string[]): boolean {
	return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

function stripParenthetical(name: string): string {
	return name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

function parseNumber(value: string | undefined): number | undefined {
	if (value === undefined) return undefined;
	const cleaned = value.replace(/[$,]/g, "").trim();
	if (!cleaned || /^[-—–]$/.test(cleaned)) return undefined;
	const num = Number(cleaned);
	return Number.isFinite(num) ? num : undefined;
}

function extractTables(mdx: string): string[][] {
	const tables: string[][] = [];
	let current: string[] | undefined;
	for (const line of mdx.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed.startsWith("|")) {
			if (current !== undefined) {
				tables.push(current);
				current = undefined;
			}
			continue;
		}
		current ??= [];
		current.push(trimmed);
	}
	if (current !== undefined) tables.push(current);
	return tables;
}

// ---------------------------------------------------------------------------
// Applying parsed/cached data to the store
// ---------------------------------------------------------------------------

/** Map of normalized doc display names -> model id (from the embedded table). */
function buildDocNameIndex(): Map<string, string> {
	const index = new Map<string, string>();
	for (const limits of GO_MODEL_LIMITS) {
		for (const name of limits.docNames) {
			index.set(normalizeModelName(name), limits.id);
		}
	}
	return index;
}

/** Map of normalized pi catalog names -> model id (covers newly added models). */
function buildRuntimeNameIndex(models: readonly { provider: string; name: string; id: string }[]): Map<string, string> {
	const index = new Map<string, string>();
	for (const model of models) {
		if (model.provider !== "opencode-go") continue;
		index.set(normalizeModelName(model.name), model.id);
		const stripped = stripParenthetical(model.name);
		if (stripped) index.set(normalizeModelName(stripped), model.id);
	}
	return index;
}

/**
 * Merge parsed doc data into the store. Returns the number of models updated.
 * Unknown doc models (no matching pi id) are skipped.
 */
export function applyDoc(
	store: LimitsStore,
	doc: Map<string, DocModelPatch>,
	models: readonly { provider: string; name: string; id: string }[] = [],
): number {
	const embeddedIndex = buildDocNameIndex();
	const runtimeIndex = buildRuntimeNameIndex(models);
	let applied = 0;
	for (const [normalized, patch] of doc) {
		const id = embeddedIndex.get(normalized) ?? runtimeIndex.get(normalized);
		if (!id) continue;
		store.update(id, patch);
		applied += 1;
	}
	return applied;
}

// ---------------------------------------------------------------------------
// On-disk cache
// ---------------------------------------------------------------------------

interface CachePayload {
	fetchedAt: number;
	url: string;
	models: Array<{
		id: string;
		monthlyUsage?: number;
		requestsPer5h?: number;
		requestsPerWeek?: number;
		requestsPerMonth?: number;
	}>;
}

function cacheFilePath(): string {
	return path.join(getAgentDir(), "opencode-go-limits", "cache.json");
}

export function readCachedLimits(): { payload: CachePayload; stale: boolean } | undefined {
	try {
		const parsed: unknown = JSON.parse(readFileSync(cacheFilePath(), "utf-8"));
		if (!isCachePayload(parsed)) return undefined;
		return { payload: parsed, stale: Date.now() - parsed.fetchedAt >= CACHE_TTL_MS };
	} catch {
		return undefined;
	}
}

/** Merge a cache payload into the store (defined fields only). */
export function applyCachedLimits(store: LimitsStore, payload: CachePayload): void {
	for (const model of payload.models) {
		store.update(model.id, {
			monthlyUsage: model.monthlyUsage,
			requestsPer5h: model.requestsPer5h,
			requestsPerWeek: model.requestsPerWeek,
			requestsPerMonth: model.requestsPerMonth,
		});
	}
}

/** Persist the current store (embedded + latest doc data) to the cache. */
export function writeCachedLimits(store: LimitsStore): void {
	const payload: CachePayload = {
		fetchedAt: Date.now(),
		url: GO_MDX_URL,
		models: store.entries().map(({ id, monthlyUsage, requestsPer5h, requestsPerWeek, requestsPerMonth }) => ({
			id,
			monthlyUsage,
			requestsPer5h,
			requestsPerWeek,
			requestsPerMonth,
		})),
	};
	try {
		const file = cacheFilePath();
		mkdirSync(path.dirname(file), { recursive: true });
		writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, "utf-8");
	} catch {
		// Cache writes are best-effort; never fail the session over them.
	}
}

function isCachePayload(value: unknown): value is CachePayload {
	if (typeof value !== "object" || value === null) return false;
	const record = value as Record<string, unknown>;
	if (typeof record.fetchedAt !== "number" || typeof record.url !== "string") return false;
	return (
		Array.isArray(record.models) &&
		record.models.every((model) => {
			if (typeof model !== "object" || model === null) return false;
			const m = model as Record<string, unknown>;
			return typeof m.id === "string";
		})
	);
}

// ---------------------------------------------------------------------------
// Refresh orchestration
// ---------------------------------------------------------------------------

export interface RefreshResult {
	/** Where the applied values came from. */
	source: "cache" | "fetch" | "none";
	/** Number of models updated. */
	applied: number;
}

export async function fetchGoMdx(): Promise<string> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
	try {
		const response = await fetch(GO_MDX_URL, {
			signal: controller.signal,
			headers: { "User-Agent": "pi-opencode-go-limits" },
		});
		if (!response.ok) throw new Error(`go.mdx fetch failed: HTTP ${response.status}`);
		return await response.text();
	} finally {
		clearTimeout(timer);
	}
}

/**
 * Refresh the store from the periodic cache or, when the cache is stale or
 * missing, by fetching and parsing the live go.mdx. Falls back to the
 * last-known cached values when the fetch fails.
 */
export async function refreshLimits(
	store: LimitsStore,
	models: readonly { provider: string; name: string; id: string }[] = [],
): Promise<RefreshResult> {
	const cached = readCachedLimits();
	if (cached && !cached.stale) {
		applyCachedLimits(store, cached.payload);
		return { source: "cache", applied: cached.payload.models.length };
	}

	try {
		const mdx = await fetchGoMdx();
		const doc = parseGoMdx(mdx);
		const applied = applyDoc(store, doc, models);
		writeCachedLimits(store);
		return { source: "fetch", applied };
	} catch {
		// Network failure: keep the last-known values (even if stale).
		if (cached) {
			applyCachedLimits(store, cached.payload);
			return { source: "cache", applied: cached.payload.models.length };
		}
		return { source: "none", applied: 0 };
	}
}
