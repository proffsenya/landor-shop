import { spawn } from "node:child_process";

const app = spawn(process.execPath, ["/app/server.js"], {
  stdio: "inherit",
  env: { ...process.env, PORT: "3000", HOSTNAME: "127.0.0.1" },
});
const nginx = spawn("nginx", ["-g", "daemon off;"], { stdio: "inherit" });
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  app.kill("SIGTERM");
  nginx.kill("SIGQUIT");
  setTimeout(() => {
    app.kill("SIGKILL");
    nginx.kill("SIGKILL");
  }, 10_000).unref();
}

for (const child of [app, nginx]) {
  child.on("error", (error) => { console.error(error); stop(1); });
  child.on("exit", (code) => stop(code ?? 1));
}
process.on("SIGTERM", () => stop(0));
process.on("SIGINT", () => stop(0));
