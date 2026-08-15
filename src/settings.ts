/**
 * Persisted settings for the OpenCode Go footer status, stored under
 * `<agent dir>/opencode-go-limits/settings.json` (mirrors the hyper provider's
 * settings approach).
 */
import { getAgentDir } from "@earendil-works/pi-coding-agent";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as path from "node:path";

export interface GoStatusItems {
	/** Show the monthly usage limit for the selected model. */
	monthly: boolean;
}

const DEFAULT_STATUS_ITEMS: GoStatusItems = {
	monthly: true,
};

function settingsDir(): string {
	return path.join(getAgentDir(), "opencode-go-limits");
}

function settingsPath(): string {
	return path.join(settingsDir(), "settings.json");
}

export function defaultGoStatusItems(): GoStatusItems {
	return { ...DEFAULT_STATUS_ITEMS };
}

/** Read the persisted status items, falling back to defaults on any error. */
export function readGoStatusItems(): GoStatusItems {
	try {
		const settings = readSettingsObject();
		const statusItems = settings.statusItems;
		if (isRecord(statusItems) && typeof statusItems.monthly === "boolean") {
			return { monthly: statusItems.monthly };
		}
	} catch {
		// fall through to defaults
	}
	return defaultGoStatusItems();
}

export function writeGoStatusItems(items: GoStatusItems): void {
	const settings = readSettingsObject();
	settings.statusItems = { ...items };
	try {
		const file = settingsPath();
		mkdirSync(settingsDir(), { recursive: true });
		writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`, "utf-8");
	} catch {
		// Best-effort; settings persistence must never break the session.
	}
}

function readSettingsObject(): Record<string, unknown> {
	const parsed: unknown = JSON.parse(readFileSync(settingsPath(), "utf-8"));
	return isRecord(parsed) ? parsed : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
