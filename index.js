// Writes one annotation with the Micaforge API. No dependencies.
import { appendFileSync, readFileSync } from "node:fs";

const TEXT_LIMIT = 280;
const TIMEOUT_MS = 15_000;

const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? "").trim();
/** Text of a workflow command on one line, as GitHub reads it. */
const escape = (text) => text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");

function required(name) {
  const value = input(name);
  if (!value) throw new Error(`The input "${name}" is empty. A secret is empty in a pull request from a fork, and when its name is wrong.`);
  return value;
}

/** The name of the release, or the first line of the newest commit. */
function defaultText() {
  const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")) : {};
  const release = event.release?.name || event.release?.tag_name;
  if (release) return `Released ${release}`;
  const commit = event.head_commit?.message.split("\n")[0];
  const sha = process.env.GITHUB_SHA?.slice(0, 7);
  return commit ? `Deployed ${sha}: ${commit}` : `Deployed ${sha}`;
}

async function annotate() {
  const site = required("site");
  const key = required("api-key");
  console.log(`::add-mask::${key}`);
  const text = input("text") || defaultText();
  const url = `${input("host").replace(/\/+$/, "")}/api/annotations?site=${encodeURIComponent(site)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "user-agent": "micaforge-annotate-action" },
    body: JSON.stringify({
      text: text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT - 3)}...` : text,
      starts_at: new Date().toISOString(),
      category: input("category") || undefined,
      color: input("color") || undefined,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const answer = await response.json().catch(() => null);
  if (!response.ok || !answer?.data) {
    const reason = answer?.error?.message ?? "the answer is not from a Micaforge server";
    const fix = { 401: "Check the secret in api-key.", 403: "Give the API key the scope manage:write.", 404: "Check the site ID, and that the API key belongs to the site's organisation." }[response.status] ?? "Check the inputs.";
    throw new Error(`Micaforge answered ${response.status}: ${reason}. ${fix}`);
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `id=${answer.data.id}\n`);
  console.log(`Marked on the chart: ${answer.data.text}`);
}

try {
  await annotate();
} catch (error) {
  const unreachable = error.cause ?? (error.name === "TimeoutError" ? error : undefined);
  const reason = unreachable ? `No answer from Micaforge (${unreachable.code ?? unreachable.message}). Check the input "host".` : error.message;
  console.log(`::error title=Micaforge annotation::${escape(reason)}`);
  process.exitCode = 1;
}
