import { test, expect } from "@playwright/test";
import { fork } from "node:child_process";
import { once } from "node:events";
async function fixture() {
  const child = fork("../backend/browser-fixture.js", [], {
    env: { ...process.env, CLIENT_URL: "http://127.0.0.1:4174" },
  });
  await once(child, "message");
  const send = async (email) => {
    child.send(email);
    await once(child, "message");
  };
  return { code: send, stop: () => send(null) };
}
let db;
test.beforeAll(async () => {
  db = await fixture();
});
test.afterAll(async () => {
  await db?.stop();
});
for (const width of [320, 390, 768, 1024, 1440]) {
  test("directory at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByText("Example Candidate")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.getByRole("button", { name: "View profile" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByLabel("Search candidates").fill("unknown");
    await expect(page.getByText("No matching profiles yet")).toBeVisible();
    await page.getByText("Reset search").click();
    await expect(page.getByText("Example Candidate")).toBeVisible();
  });
}
test("guest contact resumes after onboarding", async ({ page }) => {
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = (name, v) => page.getByLabel(name, { exact: true }).fill(v);
  await page.goto("/");
  await click("Contact");
  const email = "recruiter@example.org";
  await fill("Email address", email);
  await click("Email me a code");
  await expect(page.getByLabel("Sign-in code")).toBeVisible();
  await db.code(email);
  await fill("Sign-in code", "123456");
  await click("Verify email");
  await page.getByRole("button", { name: /a recruiter$/ }).click();
  await fill("Full name", "Example Recruiter");
  await fill("Company or consultancy", "Example Company");
  await fill("City", "Pune");
  await fill("Phone with country code", "9876543211");
  await click("Continue");
  await fill("Hiring role", "Engineer");
  await fill("Company size", "5");
  await click("Continue");
  await page.getByRole("checkbox").check();
  await click("Save profile");
  await expect(page.getByRole("link", { name: "9876543210" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("navigation").getByText("Shortlist").click();
  await expect(page.getByText("No matching saved profiles")).toBeVisible();
  await click("Discover");
  await click("View profile");
  await page.getByRole("dialog").getByLabel("Shortlist").click();
  await page.keyboard.press("Escape");
  await page.getByRole("navigation").getByText("Shortlist").click();
  await expect(page.getByText("Example Candidate")).toBeVisible();
  await click("Log out");
  await expect(page.getByText("Join free", { exact: true })).toBeVisible();
});

async function signIn(page, email) {
  await page.goto("/");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByText("Email me a code").click();
  await expect(page.getByLabel("Sign-in code")).toBeVisible();
  await db.code(email);
  await page.getByLabel("Sign-in code").fill("123456");
  await page.getByText("Verify email").click();
}
test("job seeker mobile onboarding, consent and availability", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await signIn(page, "new@example.org");
  await page.getByRole("button", { name: /job seeker$/ }).click();
  const fill = (label, value) => page.getByLabel(label).fill(value);
  const next = () => page.getByText("Continue", { exact: true }).click();
  await fill("Full name", "New Candidate");
  await fill("City", "Jaipur");
  await fill("Phone with country code", "9876543212");
  await next();
  await fill("Primary designation", "Developer");
  await fill("Relevant experience", "0");
  await fill("Core skills", "SQL");
  await next();
  await fill("Minimum", "12000");
  await fill("Maximum", "18000");
  await next();
  await page.getByText(/Work history/).click();
  await page.getByText("Add entry").first().click();
  await fill("Job title", "Intern");
  await fill("Organisation", "Engineering Studio");
  await fill("Dates or duration", "2026");
  await expect(page.getByLabel("Show my profile")).not.toBeChecked();
  await page.getByLabel("Show my profile").check();
  await page.getByLabel("I accept").check();
  await page.getByText("Save profile").click();
  await expect(page.getByText("Sharing preferences")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByText("Pause", { exact: true }).click();
  await expect(page.getByText("Paused", { exact: true })).toBeVisible();
  await page.getByText("Confirm for 7 days").click();
  await expect(
    page.getByText("Available until", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("navigation").getByText("Discover").click();
  await expect(page.getByText("New Candidate")).toBeVisible();
  await page
    .locator("article")
    .filter({ hasText: "New Candidate" })
    .getByText("View profile")
    .click();
  await expect(page.getByText(/Intern.*Engineering Studio/)).toBeVisible();
});
test("admin account search and taxonomy", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByText("About Us").click();
  await expect(page.getByText("Current availability")).toBeVisible();
  await page.getByRole("contentinfo").getByText("Contact Us").click();
  await page.getByLabel("Your name").fill("Test Visitor");
  await page.getByLabel("Reply email").fill("visitor@example.org");
  await page.getByLabel("Message").fill("Please help me update my profile.");
  await page.getByText("Send message").click();
  await expect(page.getByText("Message received")).toBeVisible();
  await signIn(page, "admin@example.org");
  await page.getByText("inbox", { exact: true }).click();
  await expect(
    page.getByText("Please help me update my profile."),
  ).toBeVisible();
  await page.getByText("Mark handled").click();
  await expect(page.getByText("Handled", { exact: true })).toBeVisible();
  await page.getByText("users", { exact: true }).click();
  await expect(page.getByText("Administration")).toBeVisible();
  await page.getByLabel("Find by email").fill("candidate@example.org");
  await expect(
    page.getByText(/Example Candidate.*candidate@example/),
  ).toBeVisible();
  await page.getByText("taxonomy", { exact: true }).click();
  await page.getByLabel("Suggestion", { exact: true }).fill("Product Designer");
  await page.getByText("Add suggestion").click();
  await expect(page.getByText(/designation.*Product Designer/)).toBeVisible();
});

for (const width of [320, 1024, 1440]) {
  test("role guides at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/");
    const navigate = async (name) => {
      if (width < 981)
        await page.getByRole("button", { name: "Open menu" }).click();
      await page
        .getByRole("navigation")
        .getByText(name, { exact: true })
        .click();
    };
    const fits = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    await navigate("How it works");
    await expect(
      page.getByText("Build your profile", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Recruiters", exact: true }).click();
    await expect(
      page.getByText("Build a shortlist", { exact: true }),
    ).toBeVisible();
    await fits();
    await expect(
      page.getByRole("button", {
        name: /^For (job seekers|recruiters)$/i,
        includeHidden: true,
      }),
    ).toHaveCount(0);
    await page.getByText("What does a Live Hiring slot count?").click();
    await expect(page.getByText(/Each unique seeker/)).toBeVisible();
    await fits();
    await page
      .getByRole("button", { name: "Job seekers", exact: true })
      .click();
    await expect(page.getByText("Create my profile")).toBeVisible();
    await fits();
    await page.getByRole("button", { name: "Recruiters", exact: true }).click();
    await page.getByText("Join as a recruiter").click();
    await expect(page.getByLabel("Email address")).toBeVisible();
  });
}
