"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdoClient = void 0;
exports.parsePrUrl = parsePrUrl;
exports.buildDiffText = buildDiffText;
const azdev = __importStar(require("azure-devops-node-api"));
const GitInterfaces_1 = require("azure-devops-node-api/interfaces/GitInterfaces");
const diff_1 = require("diff");
const MAX_FILES = 25;
// Max chars per unified diff — diffs are far smaller than full files
const MAX_DIFF_CHARS = 8_000;
function parsePrUrl(prUrl) {
    // Supports:
    //   https://dev.azure.com/{org}/{project}/_git/{repo}/pullrequest/{prId}
    //   https://{org}.visualstudio.com/{project}/_git/{repo}/pullrequest/{prId}
    const devAzure = prUrl.match(/dev\.azure\.com\/([^/]+)\/([^/]+)\/_git\/([^/]+)\/pullrequest\/(\d+)/);
    if (devAzure) {
        return {
            org: devAzure[1],
            project: decodeURIComponent(devAzure[2]),
            repo: devAzure[3],
            prId: parseInt(devAzure[4], 10),
        };
    }
    const vscom = prUrl.match(/([^/]+)\.visualstudio\.com\/([^/]+)\/_git\/([^/]+)\/pullrequest\/(\d+)/);
    if (vscom) {
        return {
            org: vscom[1],
            project: decodeURIComponent(vscom[2]),
            repo: vscom[3],
            prId: parseInt(vscom[4], 10),
        };
    }
    throw new Error(`Cannot parse ADO PR URL: ${prUrl}\n` +
        `Expected format: https://dev.azure.com/{org}/{project}/_git/{repo}/pullrequest/{id}`);
}
class AdoClient {
    org;
    project;
    pat;
    gitApi;
    b64Pat;
    latestChangedPaths = new Set();
    constructor(org, project, pat) {
        this.org = org;
        this.project = project;
        this.pat = pat;
        this.b64Pat = Buffer.from(`:${pat}`).toString("base64");
    }
    async init() {
        const authHandler = azdev.getPersonalAccessTokenHandler(this.pat);
        const connection = new azdev.WebApi(`https://dev.azure.com/${this.org}`, authHandler);
        this.gitApi = await connection.getGitApi();
    }
    async getPrMetadata(repo, prId) {
        const pr = await this.gitApi.getPullRequest(repo, prId, this.project);
        if (!pr.repository?.id || !pr.lastMergeSourceCommit?.commitId) {
            throw new Error(`PR #${prId} returned incomplete data from ADO API`);
        }
        const sourceBranch = (pr.sourceRefName ?? "").replace("refs/heads/", "");
        const targetBranch = (pr.targetRefName ?? "").replace("refs/heads/", "");
        const cloneUrl = `https://${encodeURIComponent(this.pat)}@dev.azure.com/${this.org}/${encodeURIComponent(this.project)}/_git/${encodeURIComponent(repo)}`;
        return {
            org: this.org,
            project: this.project,
            repoId: pr.repository.id,
            repoName: repo,
            prId,
            title: pr.title ?? `PR #${prId}`,
            description: pr.description ?? "",
            sourceBranch,
            targetBranch,
            sourceCommitId: pr.lastMergeSourceCommit.commitId,
            // lastMergeTargetCommit is the tip of the target branch at the time of last merge attempt
            targetCommitId: pr.lastMergeTargetCommit?.commitId ?? targetBranch,
            cloneUrl,
        };
    }
    async getChangedFiles(meta) {
        const iterations = await this.gitApi.getPullRequestIterations(meta.repoId, meta.prId, this.project);
        if (!iterations.length)
            return [];
        const latestIteration = iterations[iterations.length - 1];
        const changes = await this.gitApi.getPullRequestIterationChanges(meta.repoId, meta.prId, latestIteration.id, this.project);
        const fileChanges = (changes.changeEntries ?? [])
            .filter((c) => c.item?.isFolder !== true && c.item?.path)
            .slice(0, MAX_FILES);
        const result = await Promise.all(fileChanges.map(async (c) => {
            const path = normalizeAdoPath(c.item.path);
            const changeTypeNum = c.changeType ?? 0;
            const changeType = resolveChangeType(changeTypeNum);
            const diff = await this.fetchFileDiff(meta.repoId, path, meta.targetCommitId, meta.sourceCommitId, changeType);
            return { path, changeType, diff };
        }));
        this.latestChangedPaths = new Set(result.map((f) => f.path));
        return result;
    }
    async fetchFileDiff(repoId, filePath, oldCommitId, newCommitId, changeType) {
        const [oldContent, newContent] = await Promise.all([
            // For new files there is no old version; for deletes there is no new version
            changeType === "add"
                ? Promise.resolve("")
                : this.fetchRawContent(repoId, filePath, oldCommitId),
            changeType === "delete"
                ? Promise.resolve("")
                : this.fetchRawContent(repoId, filePath, newCommitId),
        ]);
        if (oldContent === null && newContent === null)
            return null;
        const patch = (0, diff_1.createPatch)(filePath, oldContent ?? "", newContent ?? "", oldCommitId.substring(0, 7), newCommitId.substring(0, 7), { context: 4 } // 4 lines of surrounding context per hunk
        );
        if (patch.length > MAX_DIFF_CHARS) {
            return patch.substring(0, MAX_DIFF_CHARS) + "\n... [diff truncated]";
        }
        return patch;
    }
    async fetchRawContent(repoId, filePath, version) {
        // version can be a commit SHA or a branch name — ADO accepts both
        const isCommitSha = /^[0-9a-f]{40}$/i.test(version);
        const versionType = isCommitSha ? "commit" : "branch";
        const url = `https://dev.azure.com/${this.org}/${encodeURIComponent(this.project)}` +
            `/_apis/git/repositories/${repoId}/items` +
            `?path=${encodeURIComponent(filePath)}` +
            `&versionDescriptor.versionType=${versionType}` +
            `&versionDescriptor.version=${encodeURIComponent(version)}` +
            `&api-version=7.0`;
        try {
            const resp = await fetch(url, {
                headers: { Authorization: `Basic ${this.b64Pat}` },
            });
            if (!resp.ok)
                return null;
            const contentType = resp.headers.get("content-type") ?? "";
            if (contentType.includes("octet-stream") || contentType.includes("image")) {
                return null; // skip binary files silently
            }
            return await resp.text();
        }
        catch {
            return null;
        }
    }
    async postReviewThread(meta, comment) {
        const resolvedFilePath = this.resolveCommentFilePath(comment.file);
        const thread = await this.gitApi.createThread({
            comments: [
                {
                    content: formatThreadComment(comment),
                    commentType: GitInterfaces_1.CommentType.Text,
                },
            ],
            status: GitInterfaces_1.CommentThreadStatus.Active,
            threadContext: {
                filePath: resolvedFilePath,
                rightFileStart: { line: comment.line, offset: 1 },
                rightFileEnd: { line: comment.line, offset: 1 },
            },
        }, meta.repoId, meta.prId, this.project);
        return thread.id;
    }
    resolveCommentFilePath(filePath) {
        const normalized = normalizeAdoPath(filePath);
        if (this.latestChangedPaths.has(normalized))
            return normalized;
        // LLM output may omit folder prefixes; best-effort unique suffix match.
        const suffixMatches = [...this.latestChangedPaths].filter((p) => p.endsWith(normalized));
        if (suffixMatches.length === 1)
            return suffixMatches[0];
        return normalized;
    }
    async resolveThread(meta, threadId) {
        await this.gitApi.updateThread({ status: GitInterfaces_1.CommentThreadStatus.Fixed }, meta.repoId, meta.prId, threadId, this.project);
    }
    async ignoreThread(meta, threadId) {
        await this.gitApi.updateThread({ status: GitInterfaces_1.CommentThreadStatus.WontFix }, meta.repoId, meta.prId, threadId, this.project);
    }
}
exports.AdoClient = AdoClient;
function resolveChangeType(num) {
    // VersionControlChangeType flags: Add=1, Edit=2, Delete=16, Rename=8
    if (num & 16)
        return "delete";
    if (num & 8)
        return "rename";
    if (num & 1)
        return "add";
    if (num & 2)
        return "edit";
    return "other";
}
function normalizeAdoPath(path) {
    const cleaned = path
        .trim()
        .replace(/\\/g, "/")
        .replace(/^\.?\//, "")
        .replace(/^a\//, "")
        .replace(/^b\//, "");
    return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
}
function formatThreadComment(comment) {
    const icon = comment.severity === "error"
        ? "🔴"
        : comment.severity === "warning"
            ? "🟡"
            : "🔵";
    return `${icon} **[${comment.severity.toUpperCase()}]** ${comment.body}\n`;
}
function buildDiffText(meta, files) {
    const lines = [
        `PR #${meta.prId}: ${meta.title}`,
        `Source branch: ${meta.sourceBranch}  →  Target: ${meta.targetBranch}`,
        meta.description ? `Description: ${meta.description}` : "",
        ``,
        `=== CHANGED FILES (${files.length}) ===`,
        ...files.map((f, i) => `${i + 1}. ${f.path} [${f.changeType.toUpperCase()}]`),
        ``,
        `Format: unified diff — lines starting with + were added, - were removed.`,
        `@@ -oldStart,count +newStart,count @@ headers show exact line numbers.`,
        ``,
    ];
    for (const file of files) {
        lines.push(`${"=".repeat(60)}`);
        lines.push(`FILE: ${file.path} [${file.changeType.toUpperCase()}]`);
        lines.push(`${"=".repeat(60)}`);
        if (file.diff === null) {
            lines.push(`(diff unavailable — binary or inaccessible file)`);
        }
        else {
            lines.push(file.diff);
        }
        lines.push("");
    }
    return lines.filter((l) => l !== undefined).join("\n");
}
