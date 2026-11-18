/** Forward Stripe sandbox events to the local API without logging credentials. */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const backend = path.resolve(__dirname, "../..");
require("dotenv").config({ path: path.join(backend, ".env"), quiet: true });
require("dotenv").config({ path: path.join(backend, ".env.stripe"), quiet: true, override: true });
const serve = process.argv.includes("--serve");
let server;
if (!/^sk_test_[A-Za-z0-9]+$/.test(process.env.STRIPE_SECRET_KEY || "")) {
  throw new Error("Set STRIPE_SECRET_KEY to a sandbox key in backend/.env.");
}
const localCli = path.resolve(backend, "../../.local-tools/stripe/stripe.exe");
const cli = process.env.STRIPE_CLI_PATH || (fs.existsSync(localCli) ? localCli : "stripe");
const child = spawn(cli, [
  "listen", "--skip-update", "--events",
  "checkout.session.completed,checkout.session.expired,checkout.session.async_payment_failed",
  "--forward-to", `http://127.0.0.1:${process.env.PORT || 5050}/api/extra-hours/webhook`,
], { env: { ...process.env, STRIPE_API_KEY: process.env.STRIPE_SECRET_KEY } });
// Buffer complete lines so a secret split across output chunks is never printed.
for (const stream of [child.stdout, child.stderr]) {
  let pending = "";
  stream.on("data", (chunk) => {
    pending += chunk.toString();
    const lines = pending.split(/\r?\n/);
    pending = lines.pop();
    for (const line of lines) {
      const secret = line.match(/whsec_[A-Za-z0-9]+/);
      if (secret) {
        const file = path.join(backend, ".env");
        let content = fs.readFileSync(file, "utf8");
        const entry = `STRIPE_WEBHOOK_SECRET=${secret[0]}`;
        content = /^STRIPE_WEBHOOK_SECRET=.*$/m.test(content)
          ? content.replace(/^STRIPE_WEBHOOK_SECRET=.*$/m, entry)
          : `${content}\n${entry}\n`;
        fs.writeFileSync(file, content);
        if (serve && !server) {
          server = spawn(process.execPath, ["--watch", "src/server.js"], {
            cwd: backend,
            stdio: "inherit",
            env: { ...process.env, STRIPE_WEBHOOK_SECRET: secret[0] },
          });
          server.on("exit", (code) => { child.kill(); process.exitCode = code || 0; });
          server.on("error", () => { console.error("Cannot start backend."); child.kill(); process.exitCode = 1; });
        }
        console.log(serve ? "Stripe forwarding ready; backend starting." : "Webhook secret saved. Start or restart the backend now.");
      }
      console.log(line.replace(/(?:whsec_|[srp]k_(?:test|live)_)[A-Za-z0-9]+/g, "[REDACTED]"));
    }
  });
}
child.on("error", () => { console.error("Cannot start Stripe CLI. Install it or set STRIPE_CLI_PATH."); process.exitCode = 1; });
child.on("exit", (code) => { if (server) server.kill(); process.exitCode = code || 0; });
const stop = () => { child.kill(); if (server) server.kill(); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
