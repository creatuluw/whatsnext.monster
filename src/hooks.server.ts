import {
  startOpenCodeServer,
  stopOpenCodeServer,
} from "$lib/server/opencode-process";

export async function handle({ event, resolve }) {
  return resolve(event);
}

startOpenCodeServer().then((result) => {
  if (result.running) {
    console.log(
      `[whatsnext.monster] OpenCode integration active at ${result.url}`,
    );
  } else {
    console.warn(`[whatsnext.monster] OpenCode not available: ${result.error}`);
    console.warn(
      "[whatsnext.monster] AI features will require manual provider configuration.",
    );
  }
});

process.on("SIGTERM", () => {
  stopOpenCodeServer();
  process.exit(0);
});

process.on("SIGINT", () => {
  stopOpenCodeServer();
  process.exit(0);
});
