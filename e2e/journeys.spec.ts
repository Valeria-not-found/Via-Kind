import { expect, test } from "@playwright/test";
import { completeCandidateOnboarding, login, register, unique } from "./helpers";

/*
 * Journeys A–F from the specification. Each journey uses its own browser
 * contexts; demo data is seeded fresh for every run.
 */

test("Journey A: a new candidate registers, completes onboarding, applies and withdraws", async ({ browser }) => {
  const page = await register(browser, { role: "candidate", name: "Mira Test", email: unique("mira") });
  await completeCandidateOnboarding(page, { interview: true });
  await expect(page.getByText("Your profile is live")).toBeVisible();

  // Recommendations are explained, in three separate categories, on the home page.
  await page.goto("/candidate");
  await expect(page.getByRole("heading", { name: "Strong direct matches" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where you could make a difference" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Room to grow" })).toBeVisible();

  // Open a role, see the explanation, apply through the confirmation screen.
  await page.goto("/candidate/discover?tab=jobs");
  await page.getByRole("link", { name: /Full-stack Developer/ }).first().click();
  await expect(page.getByRole("heading", { name: "Why this may suit you" })).toBeVisible();
  await expect(page.getByText("Direct compatibility")).toBeVisible();
  await page.getByRole("link", { name: "Apply", exact: true }).click();
  await expect(page.getByText("What Fjord & Field will see")).toBeVisible();
  // Contact details are not shared by default.
  await expect(page.locator('input[name=sections][value=contact]')).not.toBeChecked();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page).toHaveURL(/\/apply$/); // consent is required (checked in the browser and on the server)
  await page.locator("input[name=consent]").check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page).toHaveURL(/\/candidate\/applications\?applied=/);
  await expect(page.getByText("Application submitted")).toBeVisible();

  // The employer is notified.
  const employer = await login(browser, "hello@fjordfield.demo");
  await employer.goto("/employer/applications?status=submitted");
  await expect(employer.getByText("Mira Test")).toBeVisible();

  // Withdraw.
  await page.getByText("Withdraw…").click();
  await page.getByRole("button", { name: "Withdraw application" }).click();
  await expect(page.locator("article").filter({ hasText: "Full-stack Developer" }).getByText("Withdrawn", { exact: true }).first()).toBeVisible();
  await employer.goto("/employer/applications?status=closed");
  await employer.getByText("Mira Test").click();
  await expect(employer.getByText("Application withdrawn")).toBeVisible();
});

test("Journey B: a new employer sets up the company, Workplace DNA, team and first role", async ({ browser }) => {
  const page = await register(browser, { role: "employer", name: "Pia Employer", email: unique("pia"), company: "Harbour Labs" });

  await page.selectOption("#industry", { index: 1 });
  await page.fill("#location", "Bremen, Germany");
  await page.selectOption("#sizeBand", { index: 2 });
  await page.fill("#description", "We build open-source tools for small ports. A team of 30 engineers and designers.");
  await page.getByRole("button", { name: /Save and continue/ }).click();
  await page.waitForURL("**/employer/onboarding/dna");

  const questions = page.locator("fieldset");
  const n = await questions.count();
  for (let i = 0; i < n; i++) await questions.nth(i).locator("label").nth(i % 3).click();
  await page.getByRole("button", { name: /Save and continue/ }).click();
  await page.waitForURL("**/employer/onboarding/priorities");
  await page.getByRole("button", { name: /Save and continue/ }).click();
  await page.waitForURL("**/employer/onboarding/reality");
  await page.getByRole("button", { name: "Same as what we value" }).click();
  await page.locator("fieldset").first().locator("label").nth(2).click(); // an honest difference
  await page.getByRole("button", { name: /Save and continue/ }).click();
  await page.waitForURL("**/employer/onboarding/team");

  await page.fill("#team-name", "Platform");
  await page.getByRole("button", { name: "Add a need" }).click();
  await page.fill("#need-note-0", "We rarely try new approaches; most work refines existing tools.");
  await page.getByRole("button", { name: /Save and continue/ }).click();
  await page.waitForURL("**/employer/onboarding/job");

  await page.fill("#title", "Junior Data Engineer");
  await page.fill("#summary", "Build data pipelines for port logistics.");
  await page.fill("#description", "You'll work with our platform team on data pipelines.");
  await page.fill("#responsibilities", "Build pipelines\nWrite tests");
  await page.fill("#req-name-0", "Python");
  await page.getByRole("button", { name: "Publish role" }).click();
  await expect(page).toHaveURL(/\/employer\/jobs\/[^/]+\?created=1/);
  await expect(page.getByText("Your role is live")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Strong direct matches/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Strong complementary matches/ })).toBeVisible();

  // Candidates can now discover the company, with values vs reality labelled as self-reported.
  const cand = await login(browser, "lena@kindva.demo");
  await cand.goto("/candidate/discover?tab=companies");
  await cand.getByRole("link", { name: /Harbour Labs/ }).click();
  await expect(cand.getByText("Self-reported by the company")).toBeVisible();
  await expect(cand.getByText("Still working towards this").first()).toBeVisible();
});

test("Journey C: complementary matching is evidence-based and shown separately", async ({ browser }) => {
  const page = await login(browser, "hr@northvale.demo");
  await page.goto("/employer/jobs");
  await page.getByRole("link", { name: "Operations Analyst" }).click();
  const comp = page.getByRole("region", { name: /Strong complementary matches/ });
  await expect(comp.getByText("Amara Okafor")).toBeVisible();
  await comp.getByRole("link", { name: "Amara Okafor" }).click();
  await expect(page.getByText("Complementary contribution")).toBeVisible();
  await expect(page.getByText("Strong evidence")).toBeVisible();
  await expect(page.getByText(/Documented need/).first()).toBeVisible();
  // Direct compatibility is reported separately and honestly as limited.
  await expect(page.getByText("Direct compatibility")).toBeVisible();

  // Compare shows differences side by side with no ranking.
  await page.goto("/employer/candidates?job=");
  const ids = await page.locator("input[name=ids]").evaluateAll((els) => els.slice(0, 2).map((e) => (e as HTMLInputElement).value));
  await page.goto(`/employer/candidates/compare?ids=${ids[0]}&ids=${ids[1]}`);
  await expect(page.getByText("This is not a ranking", { exact: false })).toBeVisible();
});

test("Journey D: messaging and interview invitations between employer and candidate", async ({ browser }) => {
  const cand = await login(browser, "lena@kindva.demo");
  await cand.goto("/candidate/messages");
  await cand.getByRole("link", { name: /Fjord & Field/ }).first().click();
  await expect(cand.getByText("Interview invitation").first()).toBeVisible();
  await cand.getByRole("button", { name: "Accept" }).click();
  await expect(cand.getByRole("log").getByText(/^Accepted: /)).toBeVisible();
  await cand.fill("#msg-body", "Looking forward to it, see you Thursday!");
  await cand.keyboard.press("Enter");
  await expect(cand.getByRole("log").getByText("Looking forward to it, see you Thursday!")).toBeVisible();

  const emp = await login(browser, "hello@fjordfield.demo");
  await emp.goto("/employer/messages");
  await emp.getByRole("link", { name: /Lena Hoffmann/ }).first().click();
  await expect(emp.getByRole("log").getByText("Looking forward to it, see you Thursday!")).toBeVisible();
  await expect(emp.getByRole("log").getByText("Accepted", { exact: true })).toBeVisible();
  await emp.fill("#msg-body", "Great, talk soon.");
  await emp.getByRole("button", { name: "Send message" }).click();
  await expect(emp.getByRole("log").getByText("Great, talk soon.")).toBeVisible();

  // Employer sends a new interview invitation.
  await emp.getByRole("button", { name: "Invite to interview" }).click();
  const when = new Date(Date.now() + 7 * 864e5);
  const local = new Date(when.getTime() - when.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  await emp.fill("#inv-when", local);
  await emp.fill("#inv-loc", "Video call");
  await emp.getByRole("button", { name: "Send invitation" }).click();
  await expect(emp.getByRole("log").getByText("Awaiting reply").last()).toBeVisible();

  // Status update reaches the candidate.
  await emp.getByRole("link", { name: "View application" }).click();
  await emp.selectOption("#status", "offer_received");
  await emp.getByRole("button", { name: "Save status" }).click();
  await expect(emp.locator("p").filter({ hasText: "Applied" }).getByText("Offer received")).toBeVisible();
  await cand.goto("/candidate/applications");
  await expect(cand.getByText("Offer received").first()).toBeVisible();
  await cand.goto("/candidate/notifications");
  await expect(cand.getByText("Update on your application to Fjord & Field").first()).toBeVisible();
});

test("Journey E: an employee's monthly check-in stays private unless they share a note", async ({ browser }) => {
  const elif = await login(browser, "elif@kindva.demo");
  await elif.goto("/candidate/growth/checkin");
  for (const q of ["aligned", "autonomy", "learning", "environment", "support"]) await elif.locator(`label:has(input[name=${q}][value="4"])`).click();
  await elif.locator('label:has(input[name=goalsChanged][value="a_little"])').click();
  await elif.fill("input[name=skill]", "Client workshops");
  await elif.fill("#note", "PRIVATE-NOTE-do-not-share");
  await elif.locator("input[name=share]").check();
  await elif.fill("#summary", "I'd like to co-lead the next client workshop.");
  await elif.getByRole("button", { name: "Save check-in" }).click();
  await expect(elif).toHaveURL(/\/candidate\/growth\?done=/);
  await expect(elif.getByText("Check-in saved")).toBeVisible();
  await expect(elif.getByText("PRIVATE-NOTE-do-not-share")).toBeVisible();

  const emp = await login(browser, "people@atelierloop.demo");
  await emp.goto("/employer");
  await expect(emp.getByText("I'd like to co-lead the next client workshop.")).toBeVisible();
  await expect(emp.getByText("PRIVATE-NOTE-do-not-share")).toHaveCount(0);

  // Reminders can be switched off.
  await elif.goto("/candidate/growth");
  await elif.getByRole("button", { name: "Turn off" }).click();
  await expect(elif.getByText(/Off: no reminders/)).toBeVisible();
});

test("Journey F: privacy controls, access log, export, access control and deletion", async ({ browser, request }) => {
  // An employer views Lena's application; Lena sees it in her access log.
  const emp = await login(browser, "people@atelierloop.demo");
  await emp.goto("/employer/applications");
  await emp.getByRole("link", { name: /Lena Hoffmann/ }).first().click();
  await expect(emp.getByText("Shared with this application")).toBeVisible();
  const appUrl = emp.url();

  const lena = await login(browser, "lena@kindva.demo");
  await lena.goto("/candidate/privacy");
  await expect(lena.locator("#access-h").locator("..")).toContainText("Atelier Loop");

  // Export contains her own data.
  const res = await lena.request.get("/candidate/privacy/export");
  expect(res.status()).toBe(200);
  const data = await res.json();
  expect(data.account.email).toBe("lena@kindva.demo");
  expect(Array.isArray(data.applications)).toBe(true);

  // Unauthenticated and wrong-role access is refused.
  expect((await request.get("/candidate/privacy/export")).status()).toBe(401);
  await emp.goto("/candidate/privacy");
  await expect(emp).toHaveURL(/\/employer$/);
  const otherCompany = await login(browser, "hr@northvale.demo");
  // Pages under a loading boundary stream, so Next.js may send the not-found UI
  // with status 200 (plus noindex). What matters is that nothing is disclosed.
  const r = await otherCompany.goto(appUrl);
  expect([200, 404]).toContain(r?.status());
  await expect(otherCompany.getByRole("heading", { name: /This page isn.t here/ })).toBeVisible();
  await expect(otherCompany.getByText("Shared with this application")).toHaveCount(0);
  await expect(otherCompany.getByText("Lena Hoffmann")).toHaveCount(0);

  // Withdrawing removes the employer's access to the shared profile.
  await lena.goto("/candidate/applications");
  const card = lena.locator("article").filter({ hasText: "Creative Technologist" });
  await card.getByText("Withdraw…").click();
  await card.getByRole("button", { name: "Withdraw application" }).click();
  await expect(card.getByText("Withdrawn", { exact: true }).first()).toBeVisible();
  await emp.goto(appUrl);
  await expect(emp.getByText("Application withdrawn")).toBeVisible();

  // Hiding a section removes it from the employer preview.
  await lena.goto("/candidate/profile");
  await lena.locator("form:has(input[name=section][value=languages]) button").click();
  await lena.goto("/candidate/profile/preview");
  await expect(lena.getByRole("heading", { name: "Languages" })).toHaveCount(0);

  // A new account can be deleted completely.
  const email = unique("del");
  const temp = await register(browser, { role: "candidate", name: "Del Test", email });
  await temp.goto("/candidate/privacy");
  await temp.fill("#confirm-delete", "DELETE");
  await temp.getByRole("button", { name: "Delete my account" }).click();
  await expect(temp).toHaveURL(/\/\?deleted=1/);
  const again = await browser.newPage();
  await again.goto("/login");
  await again.fill("#email", email);
  await again.fill("#password", "correct-horse-1");
  await again.locator("form:has(#password) button[type=submit]").click();
  await expect(again).toHaveURL(/\/login/);
});
