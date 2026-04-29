import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { existsSync, statSync } from "node:fs";

export const POST: RequestHandler = async ({ request }) => {
  const body = (await request.json()) as { path: string };
  const path = body.path?.trim();

  if (!path) {
    return json({ valid: false, reason: "Path is empty" });
  }

  if (!existsSync(path)) {
    return json({ valid: false, reason: "Path does not exist" });
  }

  try {
    const stat = statSync(path);
    if (!stat.isDirectory()) {
      return json({ valid: false, reason: "Path is not a directory" });
    }
    return json({ valid: true, path });
  } catch {
    return json({ valid: false, reason: "Cannot access path" });
  }
};
