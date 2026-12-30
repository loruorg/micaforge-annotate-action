import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

/** Runs the action against a server that gives `answer`, and returns what each side saw. */
async function run(inputs, event, answer = { status: 201, body: { data: { id: "a1", text: "ok" } } }) {
  const requests = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    requests.push({ method: req.method, url: req.url, authorization: req.headers.authorization, body: JSON.parse(body) });
    res.writeHead(answer.status, { "content-type": "application/json" }).end(JSON.stringify(answer.body));
  }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const folder = mkdtempSync(join(tmpdir(), "annotate-"));
  writeFileSync(join(folder, "event.json"), JSON.stringify(event));
  writeFileSync(join(folder, "output"), "");
  const all = { "api-key": "mfg_test", site: "1", host: `http://127.0.0.1:${server.address().port}/`, category: "release", color: "neutral", ...inputs };
  const env = { PATH: process.env.PATH, GITHUB_SHA: "0123456789abcdef", GITHUB_EVENT_PATH: join(folder, "event.json"), GITHUB_OUTPUT: join(folder, "output") };
  for (const [name, value] of Object.entries(all)) env[`INPUT_${name.toUpperCase()}`] = value;
  const { code, log } = await new Promise((resolve) => execFile(process.execPath, ["index.js"], { env }, (error, stdout) => resolve({ code: error?.code ?? 0, log: stdout })));
  server.close();
  return { code, log, request: requests[0], output: readFileSync(join(folder, "output"), "utf8") };
}

test("marks a release", async () => {
  const { code, request, output } = await run({}, { release: { name: "2.4.0", tag_name: "v2.4.0" } });
  assert.equal(code, 0);
  assert.equal(request.url, "/api/annotations?site=1");
  assert.equal(request.authorization, "Bearer mfg_test");
  const { starts_at, ...rest } = request.body;
  assert.ok(Math.abs(Date.now() - Date.parse(starts_at)) < 60_000);
  assert.deepEqual(rest, { text: "Released 2.4.0", category: "release", color: "neutral" });
  assert.equal(output, "id=a1\n");
});

test("takes the text of the commit, the input, or the commit ID", async () => {
  const push = { head_commit: { message: `fix: a ${"long ".repeat(80)}title\n\nBody` } };
  const { text } = (await run({}, push)).request.body;
  assert.match(text, /^Deployed 0123456: fix: a long/);
  assert.equal(text.length, 280);
  assert.equal((await run({ text: "Pricing page" }, push)).request.body.text, "Pricing page");
  assert.equal((await run({}, {})).request.body.text, "Deployed 0123456");
});

test("fails with the reason and the fix", async () => {
  const refused = await run({}, {}, { status: 403, body: { error: { message: "missing scope" } } });
  assert.equal(refused.code, 1);
  assert.match(refused.log, /::error.*403: missing scope.*manage:write/);
  assert.match((await run({ "api-key": "" }, {})).log, /"api-key" is empty/);
  assert.match((await run({ host: "http://127.0.0.1:1" }, {})).log, /No answer from Micaforge/);
});
