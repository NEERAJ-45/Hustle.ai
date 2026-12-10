import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";

const BACKEND = "http://localhost:5000";
const MODEL = "http://localhost:8000";
const DEMO = { email: "neeraj@hustle.ai", password: "Pass@1234" };

let token = "";
let userId = "";
let jobId = "";

test.describe.configure({ mode: "serial" });

async function login(page: import("@playwright/test").Page) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto("/login");
      await page.waitForFunction(() => {
        const input = document.querySelector('input[type="email"]');
        return (
          !!input &&
          Object.keys(input).some((key) => key.startsWith("__reactProps$"))
        );
      });
      const email = page.locator('input[type="email"]');
      const password = page.locator('input[type="password"]');
      await email.fill(DEMO.email);
      await password.fill(DEMO.password);
      await expect(email).toHaveValue(DEMO.email);
      await expect(password).toHaveValue(DEMO.password);
      await page.getByRole("button", { name: /Sign in/i }).click();
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
      await expect(page.getByText("Profile Completion")).toBeVisible();
      return;
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

test("services are healthy", async ({ request }) => {
  const backend = await request.get(`${BACKEND}/health`);
  expect(backend.ok()).toBeTruthy();
  const backendBody = await backend.json();
  expect(backendBody.success).toBe(true);

  const model = await request.get(`${MODEL}/`);
  expect(model.ok()).toBeTruthy();
  expect((await model.json()).message).toMatch(/running/i);

  expect((await request.get("/")).ok()).toBeTruthy();
});

test("landing page loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Hustle/i);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
});

test("login via UI and dashboard loads data", async ({ page }) => {
  await login(page);
  await expect(page.getByText(/Welcome back, Demo User/i)).toBeVisible();
  await expect(page.getByText("Job Matches", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Failed to load dashboard data")).toHaveCount(0);
});

test("jobs page lists seeded jobs from backend", async ({ page }) => {
  await login(page);
  await page.goto("/dashboard/jobs");
  await expect(page.getByRole("heading", { name: /Job Search/i })).toBeVisible();
  await expect(page.getByText(/Frontend Engineer/i).first()).toBeVisible();
  await expect(page.getByText(/Senior React Developer/i).first()).toBeVisible();
});

test("API login returns token and profile", async ({ request }) => {
  const login = await request.post(`${BACKEND}/api/v1/auth/login`, {
    data: DEMO,
  });
  expect(login.ok()).toBeTruthy();
  const body = await login.json();
  token = body.data.token;
  userId = body.data.user.id || body.data.user._id;
  expect(token).toBeTruthy();
  expect(userId).toMatch(/^[a-f0-9]{24}$/);

  const me = await request.get(`${BACKEND}/api/v1/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(me.ok()).toBeTruthy();
  expect((await me.json()).data.email).toBe(DEMO.email);
});

test("backend jobs API returns jobs", async ({ request }) => {
  const res = await request.get(`${BACKEND}/api/v1/jobs?page=1&limit=10`);
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  const jobs = body.data || body.jobs || [];
  expect(jobs.length).toBeGreaterThan(0);
  jobId = jobs[0]._id || jobs[0].id;
  expect(jobId).toMatch(/^[a-f0-9]{24}$/);
});

test("resume upload works", async ({ request }) => {
  const filePath = path.resolve(__dirname, "../../../backend/Resume.pdf");
  const res = await request.post(`${BACKEND}/api/v1/resumes`, {
    headers: { Authorization: `Bearer ${token}` },
    multipart: {
      title: `Pipeline Resume ${Date.now()}`,
      resume: {
        name: "Resume.pdf",
        mimeType: "application/pdf",
        buffer: fs.readFileSync(filePath),
      },
    },
  });
  expect(res.status()).toBe(201);
  expect((await res.json()).success).toBe(true);
});

test("auto-apply job is enqueued in Redis", async ({ request }) => {
  const res = await request.post(`${BACKEND}/api/v1/jobs/auto-apply`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      candidateId: userId,
      jobId,
      resumeUrl: "uploads/files/demo-resume.pdf",
    },
  });
  expect(res.status()).toBe(202);
  const body = await res.json();
  expect(body.success).toBe(true);
  expect(body.data.jobId).toBeTruthy();
});

test("Apply button in UI queues the auto-apply pipeline", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await login(page);
  await page.goto("/dashboard/jobs");

  const jobTitle = "Backend Node Engineer";
  const card = page
    .getByRole("heading", { name: jobTitle, exact: true })
    .locator("xpath=ancestor::*[@data-slot='card'][1]");
  await expect(card).toBeVisible({ timeout: 60_000 });
  await card.getByRole("button", { name: /^Apply$/ }).click();

  await expect(page.getByText(/Application queued/i)).toBeVisible({
    timeout: 15_000,
  });

  const apiLogin = await request.post(`${BACKEND}/api/v1/auth/login`, {
    data: DEMO,
  });
  const uiToken = (await apiLogin.json()).data.token;

  await expect
    .poll(
      async () => {
        const res = await request.get(`${BACKEND}/api/v1/dashboard`, {
          headers: { Authorization: `Bearer ${uiToken}` },
        });
        if (!res.ok()) return false;
        const apps = (await res.json()).data?.applicationsList || [];
        return apps.some((app: { job?: string }) =>
          app.job?.startsWith(jobTitle),
        );
      },
      { timeout: 120_000, intervals: [1000, 2000, 5000] },
    )
    .toBe(true);
});

test("AI matching pipeline returns ranked jobs", async ({ request }) => {
  test.setTimeout(300_000);
  const res = await request.get(`${MODEL}/api/v1/jobmatches/${userId}`);
  expect(res.ok()).toBeTruthy();

  const body = await res.json();
  expect(Array.isArray(body.matches)).toBe(true);
  expect(body.matches.length).toBeGreaterThan(0);

  const scores = body.matches.map((m: { score: number }) => m.score);
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  for (const match of body.matches) {
    expect(match.jobId).toMatch(/^[a-f0-9]{24}$/);
    expect(match.jobTitle).toBeTruthy();
    expect(match.score).toBeGreaterThan(0);
    expect(match.score).toBeLessThanOrEqual(1);
  }

  const titles = body.matches.map((m: { jobTitle: string }) => m.jobTitle);
  expect(titles).toContain("Frontend Engineer");
});

test("signup creates a user and reaches dashboard", async ({ page }) => {
  const email = `pipeline-${Date.now()}@hustle.com`;
  await page.goto("/signup");
  await page.getByPlaceholder("John Doe").fill("Pipeline Tester");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill("Pass@12345");
  await page.getByRole("button", { name: /Create account/i }).click();

  await expect(page.getByText(/Welcome back/i)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText("Failed to load dashboard data")).toHaveCount(0);
});

test("tailored resume is generated fresh per job JD", async ({ page }) => {
  await login(page);

  const tailorFor = (jobTitle: string) =>
    page.evaluate(async (title) => {
      const session = await (await fetch("/api/auth/session")).json();
      const token = session.user.token;
      const jobsRes = await fetch("/backend-proxy/api/v1/jobs?limit=50");
      const jobs = (await jobsRes.json()).data as Array<{ _id: string; title: string }>;
      const job = jobs.find((j) => j.title === title) || jobs[0];
      const res = await fetch("/backend-proxy/api/v1/resumes/tailor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ jobId: job._id }),
      });
      return { status: res.status, jobTitle: job.title, data: (await res.json()).data };
    }, jobTitle);

  const frontend = await tailorFor("Frontend Engineer");
  const backend = await tailorFor("Backend Node Engineer");

  for (const result of [frontend, backend]) {
    expect(result.status).toBe(201);
    expect(result.data.title).toContain(`Tailored - ${result.jobTitle}`);
    expect(result.data.aiGenerated.isTailored).toBe(true);
    expect(result.data.extractedData.keywords.length).toBeGreaterThan(0);
    expect(fs.existsSync(result.data.fileInfo.filePath)).toBe(true);
    expect(fs.statSync(result.data.fileInfo.filePath).size).toBeGreaterThan(0);
  }

  expect(frontend.data.fileInfo.filePath).not.toBe(backend.data.fileInfo.filePath);
  expect(frontend.data.title).not.toBe(backend.data.title);
  expect(frontend.data.extractedData.keywords).not.toEqual(
    backend.data.extractedData.keywords,
  );
  expect(frontend.data.extractedData.skills[0]).toBe("React");
  expect(backend.data.extractedData.skills[0]).toBe("Node.js");

  await page.goto("/dashboard/resumes");
  await expect(page.getByText(frontend.data.title).first()).toBeVisible();
  await expect(page.getByText(backend.data.title).first()).toBeVisible();
});
