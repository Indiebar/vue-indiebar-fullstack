import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const sha = process.argv[2];
if (!sha || !/^[a-f0-9]{40}$/i.test(sha)) {
  console.error("Укажите полный SHA коммита, отправленного в master.");
  process.exit(2);
}

const requiredWorkflows = [".github/workflows/ci.yml", ".github/workflows/codeql.yml"];
const api = "https://api.github.com/repos/Indiebar/vue-indiebar-fullstack";
const deadline = Date.now() + 30 * 60 * 1000;

try {
  const credentials = execFileSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\npath=Indiebar/vue-indiebar-fullstack.git\n\n",
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  const token = credentials
    .split("\n")
    .find((line) => line.startsWith("password="))
    ?.slice(9);
  if (!token) throw new Error("Нет локальной авторизации GitHub через Git credential helper.");

  async function request(path) {
    const response = await fetch(`${api}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`GitHub API вернул HTTP ${response.status}.`);
    return response;
  }

  while (Date.now() < deadline) {
    const result = await (
      await request(`/actions/runs?branch=master&event=push&head_sha=${sha}&per_page=100`)
    ).json();
    const runsByPath = new Map();
    for (const run of result.workflow_runs) {
      if (run.head_sha === sha && !runsByPath.has(run.path)) runsByPath.set(run.path, run);
    }
    const runs = [...runsByPath.values()];
    if (
      requiredWorkflows.every((path) => runsByPath.has(path)) &&
      runs.every((run) => run.status === "completed")
    ) {
      let failed = false;
      for (const run of runs) {
        console.log(`${run.name}: ${run.conclusion} — ${run.html_url}`);
        if (run.conclusion === "success") continue;
        failed = true;
        const jobs = await (await request(`/actions/runs/${run.id}/jobs?per_page=100`)).json();
        for (const job of jobs.jobs.filter(
          (item) => item.conclusion !== "success" && item.conclusion !== "skipped",
        )) {
          console.log(`${job.name}: ${job.conclusion} — ${job.html_url}`);
          const log = await (await request(`/actions/jobs/${job.id}/logs`)).text();
          console.log(log.slice(-30000));
        }
      }
      process.exitCode = failed ? 1 : 0;
      break;
    }
    await sleep(20000);
  }
  if (Date.now() >= deadline) {
    console.error("Истекло время ожидания CI. Проверьте запуск GitHub Actions.");
    process.exitCode = 2;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Не удалось проверить GitHub Actions.");
  process.exitCode = 2;
}
