import assert from "node:assert/strict";
import test from "node:test";

if (typeof globalThis.fetch !== "function") {
  globalThis.fetch = (async () => {
    throw new Error("test fetch should not be called");
  }) as typeof fetch;
}

const { loadAppConfig } = require("../src/config/env") as typeof import("../src/config/env");
const { createLlmProvider } = require("../src/llm/factory") as typeof import("../src/llm/factory");
const { LlmProviderError } = require("../src/llm/types") as typeof import("../src/llm/types");

function withEnv(
  env: Record<string, string | undefined>,
  fn: () => void
): void {
  const keys = Object.keys(env);
  const original = new Map<string, string | undefined>();

  for (const key of keys) {
    original.set(key, process.env[key]);
    const value = env[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  try {
    fn();
  } finally {
    for (const key of keys) {
      const value = original.get(key);
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

function expectProcessExit(fn: () => void): number {
  const originalExit = process.exit;
  const originalError = console.error;
  let exitCode = -1;

  console.error = () => undefined;
  process.exit = ((code?: number) => {
    exitCode = code ?? 0;
    throw new Error("process.exit called");
  }) as typeof process.exit;

  try {
    assert.throws(fn, /process\.exit called/);
    return exitCode;
  } finally {
    process.exit = originalExit;
    console.error = originalError;
  }
}

test("loadAppConfig accepts case-insensitive provider values", () => {
  withEnv(
    {
      LLM_PROVIDER: "OpenRouter",
      OPENROUTER_API_KEY: "test-openrouter-key",
      AZURE_DEVOPS_TOKEN: "test-ado-token",
    },
    () => {
      const config = loadAppConfig();

      assert.equal(config.provider, "openrouter");
      assert.equal(config.openrouterApiKey, "test-openrouter-key");
    }
  );
});

test("loadAppConfig reports missing openrouter credentials clearly", () => {
  withEnv(
    {
      LLM_PROVIDER: "openrouter",
      AZURE_DEVOPS_TOKEN: "test-ado-token",
      OPENROUTER_API_KEY: undefined,
    },
    () => {
      const exitCode = expectProcessExit(() => {
        loadAppConfig();
      });

      assert.equal(exitCode, 1);
    }
  );
});

test("createLlmProvider accepts all configured providers", () => {
  const cursorProvider = createLlmProvider({
    provider: "cursor",
    cursorApiKey: "cursor-key",
  });
  const claudeProvider = createLlmProvider({
    provider: "claude",
    claudeApiKey: "claude-key",
  });
  const openaiProvider = createLlmProvider({
    provider: "openai",
    openaiApiKey: "openai-key",
  });
  const openrouterProvider = createLlmProvider({
    provider: "openrouter",
    openrouterApiKey: "openrouter-key",
    openrouterBaseUrl: "https://openrouter.ai/api/v1",
  });

  assert.equal(cursorProvider.id, "cursor");
  assert.equal(claudeProvider.id, "claude");
  assert.equal(openaiProvider.id, "openai");
  assert.equal(openrouterProvider.id, "openrouter");
});

test("createLlmProvider reports unsupported provider values clearly", () => {
  assert.throws(
    () => {
      createLlmProvider({
        provider: "made-up-provider",
      });
    },
    (error: unknown) => {
      assert.ok(error instanceof LlmProviderError);
      assert.equal(error.code, "unsupported-provider");
      assert.equal(error.provider, "made-up-provider");
      return true;
    }
  );
});

test("createLlmProvider reports missing provider keys clearly", () => {
  assert.throws(
    () => {
      createLlmProvider({
        provider: "openrouter",
      });
    },
    /Missing required environment variable: OPENROUTER_API_KEY/
  );
});
