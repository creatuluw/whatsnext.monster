import { spawn, type ChildProcess } from "node:child_process";
import { resolve, join } from "node:path";
import { existsSync } from "node:fs";
import { homedir, platform } from "node:os";

export const OPENCODE_PORT = 4096;
export const OPENCODE_HOST = "127.0.0.1";
export const OPENCODE_URL = `http://${OPENCODE_HOST}:${OPENCODE_PORT}`;

let opencodeProcess: ChildProcess | null = null;
let started = false;
let ready = false;
let isExternal = false;

async function healthCheck(
  url: string,
): Promise<{ healthy: boolean; version?: string } | null> {
  try {
    const res = await fetch(`${url}/global/health`, {
      signal: AbortSignal.timeout(2000),
    });
    return await res.json();
  } catch {
    return null;
  }
}

async function waitForServer(
  url: string,
  maxAttempts: number,
): Promise<boolean> {
  for (let i = 0; i < maxAttempts; i++) {
    const result = await healthCheck(url);
    if (result?.healthy) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function findOpenCodeBinary(): string | null {
  const isWin = platform() === "win32";

  if (process.env.OPENCODE_BINARY) {
    return process.env.OPENCODE_BINARY;
  }

  const pathEnv = process.env.PATH || "";
  const separators = isWin ? ";" : ":";
  const extensions = isWin ? [".cmd", ".exe", ""] : [""];

  for (const dir of pathEnv.split(separators)) {
    for (const ext of extensions) {
      const candidate = resolve(dir, `opencode${ext}`);
      if (existsSync(candidate)) return candidate;
    }
  }

  if (isWin) {
    const npmPrefixes = [
      join(homedir(), "AppData", "Roaming", "npm"),
      join(homedir(), "AppData", "Local", "npm"),
      "C:\\Program Files\\nodejs",
    ];
    for (const dir of npmPrefixes) {
      for (const ext of [".cmd", ".exe"]) {
        const candidate = join(dir, `opencode${ext}`);
        if (existsSync(candidate)) return candidate;
      }
    }
  } else {
    const unixPaths = [
      "/usr/local/bin",
      "/usr/bin",
      join(homedir(), ".local", "bin"),
      join(homedir(), "go", "bin"),
    ];
    for (const dir of unixPaths) {
      const candidate = join(dir, "opencode");
      if (existsSync(candidate)) return candidate;
    }
  }

  return null;
}

export async function startOpenCodeServer(): Promise<{
  running: boolean;
  url: string;
  error?: string;
}> {
  if (ready) {
    return { running: true, url: OPENCODE_URL };
  }

  const existing = await healthCheck(OPENCODE_URL);
  if (existing?.healthy) {
    ready = true;
    started = true;
    isExternal = true;
    console.log(
      `[whatsnext.monster] Using existing OpenCode server at ${OPENCODE_URL}`,
    );
    return { running: true, url: OPENCODE_URL };
  }

  if (started && opencodeProcess) {
    return { running: false, url: OPENCODE_URL, error: "Server starting..." };
  }

  const binary = findOpenCodeBinary();
  if (!binary) {
    return {
      running: false,
      url: OPENCODE_URL,
      error: "OpenCode not found. Install it or set OPENCODE_BINARY.",
    };
  }

  console.log(
    `[whatsnext.monster] Starting OpenCode server (${binary}) on port ${OPENCODE_PORT}...`,
  );

  const isWin = platform() === "win32";

  try {
    opencodeProcess = spawn(
      isWin ? binary : binary,
      ["serve", "--port", String(OPENCODE_PORT), "--hostname", OPENCODE_HOST],
      {
        stdio: ["ignore", "pipe", "pipe"],
        detached: false,
        windowsHide: true,
        shell: isWin,
        env: { ...process.env },
      },
    );

    opencodeProcess.on("error", (err) => {
      console.error("[whatsnext.monster] OpenCode process error:", err.message);
      opencodeProcess = null;
      started = false;
      ready = false;
    });

    opencodeProcess.on("exit", (code) => {
      if (code !== 0 && code !== null) {
        console.warn(
          `[whatsnext.monster] OpenCode process exited with code ${code}`,
        );
      }
      opencodeProcess = null;
      started = false;
      ready = false;
    });

    if (opencodeProcess.stderr) {
      opencodeProcess.stderr.on("data", (data: Buffer) => {
        const msg = data.toString().trim();
        if (msg) console.log(`[opencode] ${msg}`);
      });
    }

    if (opencodeProcess.stdout) {
      opencodeProcess.stdout.on("data", (data: Buffer) => {
        const msg = data.toString().trim();
        if (msg) console.log(`[opencode] ${msg}`);
      });
    }

    started = true;

    const serverReady = await waitForServer(OPENCODE_URL, 40);
    if (serverReady) {
      ready = true;
      console.log(
        `[whatsnext.monster] OpenCode server ready at ${OPENCODE_URL}`,
      );
      return { running: true, url: OPENCODE_URL };
    }

    return {
      running: false,
      url: OPENCODE_URL,
      error: "OpenCode server did not become ready in time",
    };
  } catch (err: any) {
    started = false;
    return {
      running: false,
      url: OPENCODE_URL,
      error: `Failed to start OpenCode: ${err.message}`,
    };
  }
}

export function stopOpenCodeServer() {
  if (isExternal) {
    console.log(
      "[whatsnext.monster] OpenCode server is external, not stopping.",
    );
    isExternal = false;
  } else if (opencodeProcess && !opencodeProcess.killed) {
    console.log("[whatsnext.monster] Stopping OpenCode server...");
    try {
      if (platform() === "win32") {
        spawn("taskkill", ["/pid", String(opencodeProcess.pid), "/t", "/f"], {
          shell: true,
        });
      } else {
        opencodeProcess.kill("SIGTERM");
      }
    } catch {}
    opencodeProcess = null;
  }
  started = false;
  ready = false;
}

export function isServerReady(): boolean {
  return ready;
}
