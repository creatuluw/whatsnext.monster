import type { AIProvider } from "../provider";
import type { AICompletionRequest, AICompletionResponse } from "$lib/types";
import {
  OPENCODE_URL,
  startOpenCodeServer,
} from "$lib/server/opencode-process";

function getServerUrl(): string {
  return process.env.OPENCODE_SERVER_URL || OPENCODE_URL;
}

async function api(path: string, opts?: RequestInit): Promise<any> {
  const url = `${getServerUrl()}${path}`;
  const res = await fetch(url, {
    ...opts,
    headers: { "Content-Type": "application/json", ...opts?.headers },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenCode API error ${res.status}: ${text}`);
  }
  return res.json();
}

export async function isOpenCodeAvailable(): Promise<{
  available: boolean;
  model?: string;
  version?: string;
  error?: string;
}> {
  try {
    await startOpenCodeServer();
    const health = await api("/global/health");
    if (!health.healthy) {
      return { available: false, error: "Server not healthy" };
    }
    const config = await api("/config");
    return {
      available: true,
      model: config.model || "auto",
      version: health.version,
    };
  } catch (e: any) {
    return {
      available: false,
      error: e.message || "Cannot connect to OpenCode server",
    };
  }
}

export class OpenCodeProvider implements AIProvider {
  name = "opencode";
  model = "auto";

  constructor(_apiKey?: string, model?: string) {
    if (model && model !== "auto") this.model = model;
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    await startOpenCodeServer();

    const session = await api("/session", {
      method: "POST",
      body: JSON.stringify({ title: `whatsnext-${Date.now()}` }),
    });

    const sessionId = session.id;

    try {
      const body: any = {
        parts: [{ type: "text", text: request.prompt }],
      };

      if (this.model !== "auto") {
        const [providerID, ...rest] = this.model.split("/");
        body.model = { providerID, modelID: rest.join("/") };
      }

      const result = await api(`/session/${sessionId}/message`, {
        method: "POST",
        body: JSON.stringify(body),
      });

      const text = (result.parts || [])
        .filter((p: any) => p.type === "text" && p.text)
        .map((p: any) => p.text)
        .join("\n");

      return {
        text,
        tokensUsed: result.info?.tokens?.output,
        provider: result.info?.providerID || this.name,
        model: result.info?.modelID || this.model,
      };
    } finally {
      try {
        await api(`/session/${sessionId}`, { method: "DELETE" });
      } catch {}
    }
  }

  async validateKey(): Promise<boolean> {
    try {
      await startOpenCodeServer();
      const health = await api("/global/health");
      return health.healthy === true;
    } catch {
      return false;
    }
  }
}
