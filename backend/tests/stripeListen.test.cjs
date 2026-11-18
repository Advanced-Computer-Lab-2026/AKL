const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const { EventEmitter } = require("node:events");

test("shared sandbox launcher waits for signing secret, redacts it and stops both processes", () => {
  const calls = [];
  const logs = [];
  let saved = "";
  const fakeProcess = new EventEmitter();
  Object.assign(fakeProcess, {
    env: { STRIPE_SECRET_KEY: "sk_test_fixture", PORT: "5050" },
    argv: ["node", "stripeListen.js", "--serve"],
    execPath: "node",
  });
  const spawn = (file, args, options) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = () => { child.killed = true; };
    calls.push({ file, args, options, child });
    return child;
  };
  const script = path.resolve(__dirname, "../src/scripts/stripeListen.js");
  vm.runInNewContext(fs.readFileSync(script, "utf8"), {
    __dirname: path.dirname(script),
    process: fakeProcess,
    console: { log: (s) => logs.push(s), error: (s) => logs.push(s) },
    require: (name) => ({
      child_process: { spawn }, path,
      dotenv: { config: () => ({}) },
      fs: { existsSync: () => false, readFileSync: () => "PORT=5050\n", writeFileSync: (_, s) => { saved = s; } },
    })[name],
  });
  assert.equal(calls.length, 1);
  calls[0].child.stdout.emit("data", Buffer.from("Ready whsec_"));
  assert.equal(calls.length, 1);
  calls[0].child.stdout.emit("data", Buffer.from("fixture\n"));
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.env.STRIPE_WEBHOOK_SECRET, "whsec_fixture");
  assert.match(saved, /STRIPE_WEBHOOK_SECRET=whsec_fixture/);
  assert.ok(logs.every((s) => !s.includes("whsec_fixture")));
  calls[0].child.emit("exit", 1);
  assert.equal(calls[1].child.killed, true);
  fakeProcess.emit("SIGTERM");
  assert.equal(calls[0].child.killed, true);
});
