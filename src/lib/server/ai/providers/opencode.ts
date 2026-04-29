import type { AIProvider } from "../provider";
import type { AICompletionRequest, AICompletionResponse } from "$lib/types";
import {
  OPENCODE_URL,
  startOpenCodeServer,
} from "$lib/server/opencode-process";
import { EventSource } from "eventsource";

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

async function completeAsync(
  sessionId: string,
  body: Record<string, any>,
  timeoutMs: number = 120000
): Promise<string> {
  const eventUrl = `${getServerUrl()}/event`;
  const es = new EventSource(eventUrl);

  let fullText = "";
  let done = false;
  let aborted = false;

  const donePromise = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!done) {
        aborted = true;
        done = true;
        es.close();
        fetch(`${getServerUrl()}/session/${sessionId}/abort`, {
          method: "POST",
        }).catch(() => {});
        reject(new Error("OpenCode request timed out"));
      }
    }, timeoutMs);

    es.onmessage = (msg: any) => {
      if (done) return;
      try {
        const event = JSON.parse(msg.data);
        const sid =
          event.properties?.sessionID ||
          event.properties?.part?.sessionID;
        if (sid !== sessionId) return;

        if (event.type === "message.part.delta") {
          const delta = event.properties?.delta;
          if (delta) fullText += delta;
        }

        if (event.type === "message.part.updated") {
          const part = event.properties?.part;
          if (part?.sessionID === sessionId && part?.type === "text" && part.text) {
            fullText = part.text;
          }
        }

        if (
          event.type === "session.error" &&
          event.properties?.sessionID === sessionId
        ) {
          done = true;
          clearTimeout(timer);
          es.close();
          reject(
            new Error(
              event.properties?.error || "OpenCode session error"
            )
          );
        }

        if (
          event.type === "session.idle" &&
          event.properties?.sessionID === sessionId
        ) {
          done = true;
          clearTimeout(timer);
          es.close();
          resolve(fullText);
        }
      } catch {}
    };

    es.onerror = () => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        es.close();
        if (fullText) resolve(fullText);
        else reject(new Error("OpenCode SSE connection lost"));
      }
    };
  });

  await new Promise((r) => setTimeout(r, 300));

  await fetch(`${getServerUrl()}/session/${sessionId}/prompt_async`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return donePromise;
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
      const body: Record<string, any> = {
        parts: [{ type: "text", text: request.prompt }],
        agent: "whatsnext",
      };

      if (this.model !== "auto") {
        const [providerID, ...rest] = this.model.split("/");
        body.model = { providerID, modelID: rest.join("/") };
      }

      const text = await completeAsync(sessionId, body, 120000);

      return {
        text,
        provider: this.name,
        model: this.model,
      };
    } finally {
      try {
        await api(`/session/${sessionId}`, { method: "DELETE" });
      } catch {}
    }
  }

  streamComplete(request: AICompletionRequest): ReadableStream<Uint8Array> {
    const encoder = new TextEncoder();
    const model = this.model;

    return new ReadableStream({
      async start(controller) {
        try {
          await startOpenCodeServer();

          const session = await api("/session", {
            method: "POST",
            body: JSON.stringify({
              title: `whatsnext-stream-${Date.now()}`,
            }),
          });
          const sessionId = session.id;
          let esClosed = false;

          const eventUrl = `${getServerUrl()}/event`;
          const es = new EventSource(eventUrl);

          const timer = setTimeout(() => {
            if (!esClosed) {
              esClosed = true;
              es.close();
              controller.error(new Error("OpenCode stream timeout"));
              fetch(`${getServerUrl()}/session/${sessionId}/abort`, {
                method: "POST",
              }).catch(() => {});
            }
          }, 120000);

          es.onmessage = (msg: any) => {
            if (esClosed) return;
            try {
              const event = JSON.parse(msg.data);
              const sid =
                event.properties?.sessionID ||
                event.properties?.part?.sessionID;
              if (sid !== sessionId) return;

              if (event.type === "message.part.delta") {
                const delta = event.properties?.delta;
                if (delta) controller.enqueue(encoder.encode(delta));
              }

              if (event.type === "message.part.updated") {
                const part = event.properties?.part;
                if (part?.sessionID === sessionId && part?.type === "tool") {
                  esClosed = true;
                  clearTimeout(timer);
                  es.close();
                  controller.close();
                  fetch(`${getServerUrl()}/session/${sessionId}/abort`, { method: "POST" }).catch(() => {});
                  try { api(`/session/${sessionId}`, { method: "DELETE" }); } catch {}
                }
              }

              if (
                event.type === "session.error" &&
                event.properties?.sessionID === sessionId
              ) {
                esClosed = true;
                clearTimeout(timer);
                es.close();
                controller.error(
                  new Error(
                    event.properties?.error || "Session error"
                  )
                );
                try {
                  api(`/session/${sessionId}`, { method: "DELETE" });
                } catch {}
              }

              if (
                event.type === "session.idle" &&
                event.properties?.sessionID === sessionId
              ) {
                esClosed = true;
                clearTimeout(timer);
                es.close();
                controller.close();
                try {
                  api(`/session/${sessionId}`, { method: "DELETE" });
                } catch {}
              }
            } catch {}
          };

          es.onerror = () => {
            if (!esClosed) {
              esClosed = true;
              clearTimeout(timer);
              es.close();
              controller.close();
              try {
                api(`/session/${sessionId}`, { method: "DELETE" });
              } catch {}
            }
          };

          await new Promise((r) => setTimeout(r, 300));

          const body: Record<string, any> = {
            parts: [{ type: "text", text: request.prompt }],
            agent: "whatsnext",
          };

          if (model !== "auto") {
            const [providerID, ...rest] = model.split("/");
            body.model = { providerID, modelID: rest.join("/") };
          }

          await fetch(
            `${getServerUrl()}/session/${sessionId}/prompt_async`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          );
        } catch (e: any) {
          controller.error(e);
        }
      },
    });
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
