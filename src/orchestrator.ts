import "dotenv/config";
import * as readline from "readline";
import { AdoClient, buildDiffText, parsePrUrl } from "./ado/client";
import { loadAppConfig } from "./config/env";
import { runReviewAgent } from "./agents/review-agent";
import { runRemediationAgent } from "./agents/remediation-agent";
import { createLlmProvider } from "./llm/factory";
import type { LlmProvider } from "./llm/provider";
import type { ReviewComment } from "./types";

let remediationProvider: LlmProvider | undefined;

// ─── Entry Point ─────────────────────────────────────────────────────────────

async function main() {
  const prUrl = getPrUrl();
  const config = loadAppConfig();
  const reviewProvider = createLlmProvider(config);
  const pat = config.azureDevOpsToken;
  const flags = parseFlags();

  const { org, project, repo, prId } = parsePrUrl(prUrl);

  console.log(`\n╔════════════════════════════════════════╗`);
  console.log(`║        PR Review Agent — Starting       ║`);
  console.log(`╚════════════════════════════════════════╝`);
  console.log(`  PR   : ${prUrl}`);
  console.log(`  Org  : ${org}  |  Project: ${project}  |  Repo: ${repo}`);
  if (flags.reviewOnly)  console.log(`  Mode : --review-only (post threads, no remediation)`);
  if (flags.fixAll)      console.log(`  Mode : --fix-all (auto-remediate every issue)`);
  if (flags.ignoreAll)   console.log(`  Mode : --ignore-all (mark all threads Won't Fix)`);
  if (flags.fixIndices.size) console.log(`  Mode : --fix ${[...flags.fixIndices].join(",")} (remediate selected issues)`);

  // ── 1. Fetch PR metadata and diff from Azure DevOps ──────────────────────
  const ado = new AdoClient(org, project, pat);
  await ado.init();

  console.log("\n[ADO] Fetching PR metadata...");
  const meta = await ado.getPrMetadata(repo, prId);
  console.log(`  Title : ${meta.title}`);
  console.log(`  Branch: ${meta.sourceBranch} → ${meta.targetBranch}`);

  console.log("[ADO] Fetching changed files...");
  const changedFiles = await ado.getChangedFiles(meta);
  console.log(`  Files changed: ${changedFiles.length}`);

  if (changedFiles.length === 0) {
    console.log("\nNo changed files found in this PR. Exiting.");
    process.exit(0);
  }

  const diffText = buildDiffText(meta, changedFiles);

  // ── 2. Run the Review Agent ───────────────────────────────────────────────
  console.log("\n[Review Agent] Analysing diff (this may take a moment)...");
  const comments = await runReviewAgent(diffText, reviewProvider);

  if (comments.length === 0) {
    console.log("\n✅ Review Agent found no issues. PR looks good!");
    process.exit(0);
  }

  console.log(`\n[Review Agent] Found ${comments.length} issue(s).`);

  // ── 3. Post comments to the PR as ADO threads ─────────────────────────────
  console.log("[ADO] Posting review threads to PR...");
  for (const comment of comments) {
    const threadId = await ado.postReviewThread(meta, comment);
    comment.threadId = threadId;
    console.log(`  Thread #${threadId} → ${comment.file}:${comment.line}`);
  }

  // ── 4. Review-only exit ───────────────────────────────────────────────────
  if (flags.reviewOnly) {
    console.log(`\n${"═".repeat(60)}`);
    console.log(`  Review complete — PR #${meta.prId}: ${meta.title}`);
    console.log(`  ${comments.length} thread(s) posted. No remediation requested.`);
    console.log(`${"═".repeat(60)}\n`);
    process.exit(0);
  }

  // ── 5. Decision loop — Fix It or Ignore per comment ──────────────────────
  console.log(
    `\n${"─".repeat(60)}\nREVIEW COMMENTS — Respond to each:\n${"─".repeat(60)}`
  );

  let fixedCount = 0;
  let ignoredCount = 0;
  let failedCount = 0;

  for (let i = 0; i < comments.length; i++) {
    const comment = comments[i];
    const oneBasedIndex = i + 1;
    printComment(oneBasedIndex, comments.length, comment);

    const decision = resolveDecision(oneBasedIndex, flags)
      ?? await askDecision();

    if (decision.kind === "abort") {
      endApplication(decision.reason);
    }

    if (decision.value === "fix") {
      console.log(`\n[Remediation Agent] Spawning fix for issue ${oneBasedIndex}/${comments.length}...`);
      const result = await runRemediationAgent(
        comment,
        meta,
        getRemediationProvider(config),
        pat
      );

      if (result.success) {
        fixedCount++;
        console.log(`  ✅ ${result.message}`);
        if (comment.threadId !== undefined) {
          await ado.resolveThread(meta, comment.threadId);
          console.log(`  Thread #${comment.threadId} marked as Fixed.`);
        }
      } else {
        failedCount++;
        console.error(`  ❌ ${result.message}`);
        console.log(`  Thread #${comment.threadId} left as Active.`);
      }
    } else {
      ignoredCount++;
      console.log(`  Skipping.`);
      if (comment.threadId !== undefined) {
        await ado.ignoreThread(meta, comment.threadId);
        console.log(`  Thread #${comment.threadId} marked as Won't Fix.`);
      }
    }
  }

  // ── 6. Summary ───────────────────────────────────────────────────────────
  console.log(`\n${"═".repeat(60)}`);
  console.log(`  Review complete — PR #${meta.prId}: ${meta.title}`);
  console.log(`${"─".repeat(60)}`);
  console.log(`  Total issues   : ${comments.length}`);
  console.log(`  Fixed          : ${fixedCount}`);
  console.log(`  Ignored        : ${ignoredCount}`);
  if (failedCount > 0) {
    console.log(`  Failed to fix  : ${failedCount}  (threads left Active)`);
  }
  console.log(`${"═".repeat(60)}\n`);
}

// ─── Flags ───────────────────────────────────────────────────────────────────

interface CliFlags {
  reviewOnly: boolean;
  fixAll: boolean;
  ignoreAll: boolean;
  /** 1-based issue indices to auto-fix */
  fixIndices: Set<number>;
}

type DecisionResult =
  | { kind: "decision"; value: "fix" | "ignore" }
  | { kind: "abort"; reason: string };

function parseFlags(): CliFlags {
  const args = process.argv.slice(2);

  const reviewOnly = args.includes("--review-only");
  const fixAll = args.includes("--fix-all");
  const ignoreAll = args.includes("--ignore-all");

  const fixIdx = args.indexOf("--fix");
  const fixIndices = new Set<number>();
  if (fixIdx !== -1 && args[fixIdx + 1]) {
    for (const part of args[fixIdx + 1].split(",")) {
      const n = parseInt(part.trim(), 10);
      if (!isNaN(n)) fixIndices.add(n);
    }
  }

  if (fixAll && ignoreAll) {
    console.error("Error: --fix-all and --ignore-all are mutually exclusive.");
    process.exit(1);
  }

  return { reviewOnly, fixAll, ignoreAll, fixIndices };
}

/**
 * Returns the pre-determined decision for a given 1-based issue index,
 * or null if interactive mode should be used.
 */
function resolveDecision(
  index: number,
  flags: CliFlags
): DecisionResult | null {
  if (flags.fixAll) return { kind: "decision", value: "fix" };
  if (flags.ignoreAll) return { kind: "decision", value: "ignore" };
  if (flags.fixIndices.size > 0) {
    return {
      kind: "decision",
      value: flags.fixIndices.has(index) ? "fix" : "ignore",
    };
  }
  // No flags — check if stdin is a TTY; if not, default to ignore
  if (!process.stdin.isTTY) {
    console.log(`  (non-interactive: defaulting to ignore)`);
    return { kind: "decision", value: "ignore" };
  }
  return null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getPrUrl(): string {
  const idx = process.argv.indexOf("--pr");
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  // Also allow positional: ts-node orchestrator.ts <url>
  const positional = process.argv[2];
  if (positional && positional.startsWith("http")) {
    return positional;
  }
  console.error(
    "\nUsage: npm start -- --pr <url> [--review-only | --fix-all | --ignore-all | --fix <1,3,5>]\n" +
    "\n  --review-only    Post review threads only — no remediation prompts" +
    "\n  --fix-all        Auto-remediate every issue via the Remediation Agent" +
    "\n  --ignore-all     Mark all threads as Won't Fix and exit" +
    "\n  --fix <indices>  Comma-separated 1-based issue numbers to remediate" +
    "\n  (no flag)        Interactive prompt per issue (requires a TTY)\n"
  );
  process.exit(1);
}

function printComment(
  index: number,
  total: number,
  comment: ReviewComment
): void {
  const severity =
    comment.severity === "error"
      ? "🔴 ERROR"
      : comment.severity === "warning"
        ? "🟡 WARNING"
        : "🔵 SUGGESTION";

  console.log(`\n[${index}/${total}] ${severity}`);
  console.log(`  File : ${comment.file}:${comment.line}`);
  console.log(`  Issue: ${comment.body}`);
}

async function askDecision(): Promise<DecisionResult> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(
      "\n  > Fix It [f] or Ignore [i]? ",
      (answer) => {
        rl.close();
        const trimmed = answer.trim().toLowerCase();
        if (trimmed === "f" || trimmed === "fix") {
          resolve({ kind: "decision", value: "fix" });
          return;
        }
        if (trimmed === "i" || trimmed === "ignore") {
          resolve({ kind: "decision", value: "ignore" });
          return;
        }

        resolve({
          kind: "abort",
          reason: `Unsupported input "${answer.trim() || "<empty>"}". Expected "f" for Fix It or "i" for Ignore.`,
        });
      }
    );
  });
}

function endApplication(reason: string): never {
  console.log(`\n${"═".repeat(60)}`);
  console.log(`  Application ending`);
  console.log(`  Reason: ${reason}`);
  console.log(`${"═".repeat(60)}\n`);
  process.exit(0);
}

function getRemediationProvider(
  config: ReturnType<typeof loadAppConfig>
): LlmProvider {
  if (remediationProvider) {
    return remediationProvider;
  }

  remediationProvider = createLlmProvider({
    provider: "cursor",
    cursorApiKey: config.cursorApiKey,
    reviewModelId: config.reviewModelId,
  });

  return remediationProvider;
}

// ─── Run ─────────────────────────────────────────────────────────────────────

main().catch((err) => {
  console.error("\n[Fatal]", err instanceof Error ? err.message : err);
  process.exit(1);
});
