import { expect, type Browser, type Page } from "@playwright/test";

export const DEMO_PASSWORD = "kindva-demo";

export async function login(browser: Browser, email: string, password = DEMO_PASSWORD): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.locator("form:has(#password) button[type=submit]").click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}

export const unique = (prefix: string) => `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e4)}@example.com`;

export async function register(browser: Browser, opts: { role: "candidate" | "employer"; name: string; email: string; company?: string }): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`/register?role=${opts.role}`);
  await page.locator(`input[name=role][value=${opts.role}]`).check({ force: true });
  await page.fill("#fullName", opts.name);
  if (opts.company) await page.fill("#companyName", opts.company);
  await page.fill("#email", opts.email);
  await page.fill("#password", "correct-horse-1");
  await page.check("input[name=consent]");
  await page.locator("button[type=submit]").click();
  await expect(page).toHaveURL(opts.role === "candidate" ? /\/candidate\/onboarding\/basics/ : /\/employer\/onboarding\/company/);
  return page;
}

/** Completes candidate onboarding with realistic answers; skips the guided conversation unless asked. */
export async function completeCandidateOnboarding(page: Page, { interview = false } = {}) {
  await page.fill("#location", "Leipzig, Germany");
  await page.getByText("Hybrid", { exact: true }).click();
  await page.getByText("Full-time", { exact: true }).click();
  await page.getByText("Software & technology").click();
  await page.click('button:has-text("Continue")');
  await page.waitForURL("**/onboarding/background");

  await page.fill("#ed-inst", "Universität Leipzig");
  await page.fill("#ed-qual", "BSc");
  await page.fill("#ed-subj", "Computer Science");
  await page.click('button:has-text("Save education")');
  await expect(page.getByText("Universität Leipzig")).toBeVisible();
  for (const skill of ["TypeScript", "React"]) {
    await page.fill("#skill-name", skill);
    await page.click("form:has(#skill-name) button[type=submit]");
    await expect(page.getByText(skill, { exact: true }).first()).toBeVisible();
  }
  await page.click('button:has-text("Continue")');
  await page.waitForURL("**/onboarding/working-style");

  for (let i = 0; i < 7; i++) {
    const groups = page.locator("[role=radiogroup]");
    const n = await groups.count();
    for (let j = 0; j < n; j++) {
      const labels = groups.nth(j).locator("label");
      const c = await labels.count();
      await labels.nth(Math.min(c - 1, j % 2 ? 3 : 1)).click();
    }
    await page.click('button:has-text("Continue")');
  }
  await page.getByText("Learning", { exact: true }).click();
  await page.getByText("Be mentored by experienced colleagues").click();
  await page.click('button:has-text("Save and continue")');
  await page.waitForURL("**/onboarding/priorities");
  await page.click('button:has-text("Save and continue")');
  await page.waitForURL("**/onboarding/interview");

  if (interview) {
    await page.waitForSelector("#answer");
    for (let k = 0; k < 16; k++) {
      if (await page.getByText("Review what was noted").count()) break;
      if (!(await page.locator("#answer").count())) break;
      await page.fill("#answer", "For example, I built a scheduling app on my own, tested three prototypes with students, and it cut double bookings to almost zero. I want to learn Python and lead a small project.");
      await page.click('button:has-text("Send")');
      await page.waitForTimeout(400);
    }
    await expect(page.getByText("Review what was noted")).toBeVisible();
    await page.click('button:has-text("Approve and continue")');
  } else {
    await page.click('button:has-text("Skip the conversation for now")');
  }
  await page.waitForURL("**/onboarding/review");
  await page.locator('button:has-text("Publish profile")').first().click();
  await page.waitForURL("**/candidate/discover**");
}
