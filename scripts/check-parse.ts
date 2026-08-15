/**
 * Dev tool: fetch the live go.mdx, parse the limit tables and print the merged
 * per-model limits. Run with: npm run check:parse
 */
import { createLimitsStore, GO_SUBSCRIPTION_LIMITS } from "../src/limits.js";
import { applyDoc, fetchGoMdx, GO_MDX_URL, parseGoMdx } from "../src/mdx.js";

// Minimal stand-ins for pi's opencode-go catalog entries, using the display
// names pi ships (some carry a "(2x usage)" suffix) to exercise name matching.
const FAKE_PI_MODELS = [
	{ provider: "opencode-go", name: "Grok 4.5", id: "grok-4.5" },
	{ provider: "opencode-go", name: "GPT-5.6 Luna (2x usage)", id: "gpt-5.6-luna" },
	{ provider: "opencode-go", name: "GLM-5.3", id: "glm-5.3" },
	{ provider: "opencode-go", name: "GLM-5.2", id: "glm-5.2" },
	{ provider: "opencode-go", name: "GLM-5.1", id: "glm-5.1" },
	{ provider: "opencode-go", name: "Kimi K3", id: "kimi-k3" },
	{ provider: "opencode-go", name: "Kimi K2.7 Code", id: "kimi-k2.7-code" },
	{ provider: "opencode-go", name: "Kimi K2.6", id: "kimi-k2.6" },
	{ provider: "opencode-go", name: "MiMo V2.5", id: "mimo-v2.5" },
	{ provider: "opencode-go", name: "MiMo V2.5 Pro", id: "mimo-v2.5-pro" },
	{ provider: "opencode-go", name: "MiniMax-M3", id: "minimax-m3" },
	{ provider: "opencode-go", name: "MiniMax-M2.7", id: "minimax-m2.7" },
	{ provider: "opencode-go", name: "Qwen3.8 Max", id: "qwen3.8-max" },
	{ provider: "opencode-go", name: "Qwen3.7 Max", id: "qwen3.7-max" },
	{ provider: "opencode-go", name: "Qwen3.7 Plus", id: "qwen3.7-plus" },
	{ provider: "opencode-go", name: "Qwen3.6 Plus", id: "qwen3.6-plus" },
	{ provider: "opencode-go", name: "DeepSeek V4 Pro (New)", id: "deepseek-v4-pro" },
	{ provider: "opencode-go", name: "DeepSeek V4 Flash (2x usage)", id: "deepseek-v4-flash" },
	{ provider: "opencode-go", name: "Hy3", id: "hy3" },
];

async function main(): Promise<void> {
	console.log(`Fetching ${GO_MDX_URL}`);
	const mdx = await fetchGoMdx();
	const doc = parseGoMdx(mdx);
	const store = createLimitsStore();
	const applied = applyDoc(store, doc, FAKE_PI_MODELS);

	console.log(`\nDoc entries: ${doc.size} | Applied to store: ${applied}\n`);
	console.log("Subscription limits:", JSON.stringify(GO_SUBSCRIPTION_LIMITS));
	console.log("\n" + ["model id", "usage/mo", "req/5h", "req/week", "req/month"].map((h) => h.padEnd(18)).join(""));
	console.log("-".repeat(90));
	for (const limits of store.entries()) {
		console.log(
			[
				limits.id,
				`$${limits.monthlyUsage ?? "?"}`,
				`${limits.requestsPer5h ?? "?"}`,
				`${limits.requestsPerWeek ?? "?"}`,
				`${limits.requestsPerMonth ?? "?"}`,
			]
				.map((v) => String(v).padEnd(18))
				.join(""),
		);
	}

	const unresolved = [...doc.keys()].filter((key) => {
		const id = [...store.entries()].find((l) =>
			[...l.docNames].some((name) => name.toLowerCase().replace(/[^a-z0-9]/g, "") === key),
		);
		return !id;
	});
	if (unresolved.length > 0) {
		console.log(`\nDoc models not mapped to a pi id: ${unresolved.join(", ")}`);
	} else {
		console.log("\nAll doc models resolved to a pi model id.");
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
