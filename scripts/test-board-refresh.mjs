import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { boards, profile } from "./screenshot-fixtures.mjs";

// Use only fixture origins, including when a developer has a real apps/web/.env.
Object.assign(process.env, {
  VITE_SUPABASE_URL: "https://refresh-test.invalid",
  VITE_SUPABASE_ANON_KEY: "fixture-public-key",
  VITE_AI_URL: "https://grader-test.invalid",
  VITE_PIPELINE_URL: "",
});
const web = new URL("../apps/web/", import.meta.url);
const { createServer } = await import(createRequire(web.href + "package.json").resolve("vite"));
const server = await createServer({
  root: fileURLToPath(web),
  server: { host: "127.0.0.1", port: 0 },
  logLevel: "error",
});
let browser;
try {
  await server.listen();
  const base = server.resolvedUrls.local[0].replace(/\/$/, "");
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  page.on("dialog", (dialog) => dialog.accept());
  const row = { ...boards[0], talk_grade: null };
  let allowSave = false;
  let gradeCalls = 0;
  let reviewCalls = 0;
  let followupCalls = 0;
  let releaseCatalog;
  let holdCatalog = false;
  const followup = "What happens during cache failure?";
  const finding = "A hot product can overload one shard.";
  const user = { id: profile.id, aud: "authenticated", role: "authenticated", user_metadata: {}, app_metadata: {} };
  await page.addInitScript((user) => {
    localStorage.setItem(
      "sb-refresh-test-auth-token",
      JSON.stringify({
        access_token: "fixture-token",
        refresh_token: "fixture-refresh",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        token_type: "bearer",
        user,
      }),
    );
  }, user);
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(base).origin) return route.continue();
    if (!["refresh-test.invalid", "grader-test.invalid"].includes(url.hostname)) return route.abort();
    const path = url.pathname;
    let json = [];
    if (path.includes("/auth/")) json = user;
    if (path.endsWith("/profiles")) json = profile;
    if (path.endsWith("/custom_scenarios") && holdCatalog)
      await new Promise((resolve) => {
        releaseCatalog = resolve;
      });
    if (path.endsWith("/arch_boards")) {
      if (route.request().method() === "PATCH") {
        if (!allowSave) return route.abort();
        if (url.searchParams.get("updated_at") !== `eq.${row.updated_at}`) return route.fulfill({ json: null });
        Object.assign(row, route.request().postDataJSON(), { updated_at: new Date().toISOString() });
      }
      json = route.request().headers().accept?.includes("pgrst.object") ? row : [row];
    }
    if (path.endsWith("/status")) json = { grading: "available" };
    if (path.endsWith("/grade-talk-track")) {
      gradeCalls++;
      json = {
        board_id: row.id,
        score: 93,
        divergence: null,
        suggestion: {
          hardest_followup: followup,
          sections: ["requirements", "scale", "api", "dataModel", "bottleneck", "tradeoff"].map((section) => ({
            section,
            verdict: "covered",
            evidence: "Replicas",
            gap: "Explain failover.",
          })),
        },
      };
    }
    if (path.endsWith("/review-diagram")) {
      reviewCalls++;
      json = { findings: [{ impact: finding, next_step: "Partition the cache.", target: null }] };
    }
    if (path.endsWith("/grade-followups")) {
      followupCalls++;
      json = {
        score: 87,
        answers: route
          .request()
          .postDataJSON()
          .followups.map(() => ({ verdict: "covered", gap: "Bound the retry count." })),
      };
    }
    return route.fulfill({ json });
  });
  const button = (name) => page.getByRole("button", { name }).first();
  const openTalk = () => button(/talk track.*drafted/i).click();
  await page.goto(base + "/board");
  await page
    .locator("summary")
    .filter({ hasText: /saved boards/i })
    .click();
  await button(/^load$/i).click();
  await button(/evaluate design/i).click();
  await button(/review diagram with AI/i).click();
  await page.getByText(finding, { exact: true }).waitFor();
  const checklist = page.getByRole("region", { name: "Design review", exact: true }).getByRole("status");
  const beforeReview = await checklist.innerText();
  assert.match(beforeReview, /9 of 9 checks/);
  await openTalk();
  await button(/grade my reasoning/i).click();
  await page.getByRole("tab", { name: /93%/ }).waitFor();
  await page.reload();
  await openTalk();
  await page.getByRole("tab", { name: /93%/ }).waitFor();
  await page.locator("summary:visible").filter({ hasText: "Interviewer follow-ups" }).click();
  await page.getByText(followup, { exact: true }).first().waitFor();
  assert.equal(row.talk_grade, null);
  const answer = "Serve stale cache entries during failover.";
  await page.locator("textarea:visible").last().fill(answer);
  await button(/grade my answers/i).click();
  await page.getByText(/87%/).first().waitFor();
  await page.reload();
  await openTalk();
  await page.locator("summary:visible").filter({ hasText: "Interviewer follow-ups" }).click();
  await page.getByText(/87%/).first().waitFor();
  assert.equal(await page.locator("textarea:visible").last().inputValue(), answer);
  assert.equal(reviewCalls, 1);
  assert.equal(gradeCalls, 1);
  assert.equal(followupCalls, 1);
  allowSave = true;
  await page.reload();
  await page.waitForFunction(() => document.body.textContent.includes("93%"));
  await new Promise((resolve, reject) => {
    const deadline = Date.now() + 5000;
    const poll = setInterval(() => {
      if (row.talk_assessment?.followups?.score === 87) {
        clearInterval(poll);
        resolve();
      } else if (Date.now() > deadline) {
        clearInterval(poll);
        reject(Error("Recovered grade did not autosave"));
      }
    }, 40);
  });
  await page.reload();
  await page.getByText(finding, { exact: true }).waitFor();
  assert.equal(row.talk_grade, 93);
  assert.equal(await page.locator("[data-node-id]").count(), 7);
  assert.equal(await page.locator("[data-edge-id]").count(), 5);
  assert.equal(await checklist.innerText(), beforeReview);
  assert.equal(reviewCalls, 1);
  // Simulate another session saving while this tab's edit is still pending.
  const newerRow = structuredClone(row);
  allowSave = false;
  await openTalk();
  await page.getByRole("tab", { name: /write/i }).click();
  await page
    .locator("summary:visible")
    .filter({ hasText: /^requirements$/i })
    .click();
  const requirements = page.getByRole("textbox", { name: /requirements/i });
  await requirements.fill("Local pending requirements");
  row.talk_track.sections.requirements = "Newer requirements from another session";
  row.updated_at = new Date(Date.parse(row.updated_at) + 60_000).toISOString();
  allowSave = true;
  await page.reload();
  await page
    .getByText(/this board changed elsewhere/i)
    .first()
    .waitFor();
  await openTalk();
  await page
    .locator("summary:visible")
    .filter({ hasText: /^requirements$/i })
    .click();
  assert.equal(await requirements.inputValue(), "Local pending requirements");
  assert.equal(row.talk_track.sections.requirements, "Newer requirements from another session");

  // Reload the saved version after checking the local draft.
  await page
    .locator("summary")
    .filter({ hasText: /saved boards/i })
    .click();
  await button(/^load$/i).click();
  await page
    .getByText(/this board changed elsewhere/i)
    .first()
    .waitFor({ state: "hidden" });
  Object.assign(row, newerRow);
  // Another editor changes the saved diagram; its previous findings no longer apply.
  row.nodes = row.nodes.filter((node) => node.id !== "n7");
  await page.reload();
  await page.locator("[data-node-id]").first().waitFor();
  assert.equal(await page.locator("[data-node-id]").count(), 6);
  assert.equal(await page.getByText(finding, { exact: true }).count(), 0);
  holdCatalog = true;
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("combobox").first().click();
  await page.getByRole("option", { name: /ride/i }).first().click();
  assert.ok(releaseCatalog);
  const loaded = page.waitForResponse((resp) => resp.url().includes("/custom_scenarios"));
  releaseCatalog();
  await loaded;
  await page.waitForTimeout(300);
  assert.match(await page.getByRole("combobox").first().innerText(), /ride/i);
  console.log(
    "Passed: pending talk and follow-up grades, autosave retry, concurrent-save recovery, saved diagram evaluation and AI feedback, scenario switch during restore.",
  );
} finally {
  await browser?.close();
  await server.close();
}
