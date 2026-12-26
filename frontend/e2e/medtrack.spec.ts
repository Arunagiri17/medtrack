import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, role: "Admin" | "Technician" | "Ward staff", path = "/login/") {
  await page.goto(path);
  await page.getByRole("button", { name: `Continue as ${role}` }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}

async function openDevice(page: Page, tag: string) {
  await page.getByRole("link", { name: "Equipment", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search" }).fill(tag);
  await page.getByRole("link", { name: tag }).click();
  await expect(page.getByRole("button", { name: "Print tag" })).toBeVisible();
}

test("a breakdown goes from report to repair", async ({ page }, info) => {
  const title = `Alarm fault ${info.project.name} ${Date.now()}`;
  await signIn(page, "Ward staff");
  await openDevice(page, "OT-ESU-001");
  await page.getByRole("button", { name: "Report a problem" }).click();
  await page.getByLabel("What's wrong?").fill(title);
  await page.getByLabel("Details").fill("Beeps without a cause");
  await page.getByLabel("Device can't be used").check();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Do not use: under repair" })).toBeVisible();
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByText("Waiting for a technician")).toBeVisible();
  await expect(page.getByRole("button", { name: "Take this ticket" })).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out" }).click();

  await signIn(page, "Technician");
  await page.getByRole("link", { name: "Tickets", exact: true }).click();
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("button", { name: "Take this ticket" }).click();
  await page.getByLabel("What did you do?").fill("Replaced the speaker board");
  await page.getByRole("button", { name: "Mark as fixed" }).click();
  await expect(page.getByRole("heading", { name: "Resolution" })).toBeVisible();
  await expect(page.getByText("Repair finished").first()).toBeVisible();
});

test("a scanned QR link returns to the device after sign-in", async ({ page }) => {
  await signIn(page, "Ward staff", "/equipment/detail/?id=2");
  await expect(page).toHaveURL(/\/equipment\/detail\/\?id=2$/);
  await expect(page.getByText("ICU-VEN-002").first()).toBeVisible();
  await expect(page.getByRole("img", { name: "QR code for ICU-VEN-002" })).toBeVisible();
});

test("an admin registers a device", async ({ page }, info) => {
  // Calibrated today, so it never changes the overdue count another test is reading
  const tag = `E2E-${info.project.name}-${Date.now()}`;
  await signIn(page, "Admin");
  await page.getByRole("link", { name: "Equipment", exact: true }).click();
  await page.getByRole("link", { name: "Register device" }).click();
  const values = { "Asset tag": tag, "Device name": "Syringe pump", Manufacturer: "Flowmed", Model: "S1", "Serial number": "SN1", Department: "ICU", "Last calibrated": new Date().toISOString().slice(0, 10) };
  for (const [label, value] of Object.entries(values)) await page.getByLabel(label).fill(value);
  await page.getByLabel("Category").selectOption("Infusion");
  await page.getByRole("button", { name: "Register device" }).click();
  await expect(page.getByRole("heading", { name: "Syringe pump" })).toBeVisible();
  await expect(page.getByText(tag).first()).toBeVisible();
});

test("the dashboard links to the matching devices", async ({ page }) => {
  await signIn(page, "Admin");
  const overdue = page.getByRole("list", { name: "Fleet status" }).getByRole("link", { name: /Calibration overdue/ });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("devices are ready to use");
  const count = parseInt(await overdue.innerText(), 10);
  expect(count).toBeGreaterThan(0);
  await overdue.click();
  await expect(page.getByRole("button", { name: "Calibration overdue" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Devices" }).getByRole("listitem")).toHaveCount(count);
});

test("a wrong password shows a clear message", async ({ page }) => {
  await page.goto("/login/");
  await page.getByText("Sign in with email").click();
  await page.getByLabel("Email").fill("admin@medtrack.demo");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong email or password")).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`pages are accessible in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const check = async (name: string) => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect.soft(violations.map((v) => `${name}: ${v.id} ${v.nodes[0].html} ${v.nodes[0].any[0]?.message ?? ""}`)).toEqual([]);
    };
    await page.goto("/");
    await expect(page.getByText("Yes. It's ready to use.")).toBeVisible();
    await check("home");
    await page.goto("/login/");
    await expect(page.getByRole("button", { name: "Continue as Admin" })).toBeVisible();
    await check("login");
    await signIn(page, "Admin");
    await expect(page.getByText("Needs attention")).toBeVisible();
    await check("dashboard");
    await page.goto("/equipment/");
    await expect(page.getByRole("region", { name: "Devices" })).toBeVisible();
    await check("equipment");
    await page.goto("/equipment/detail/?id=1");
    await page.getByRole("button", { name: "Report a problem" }).click();
    await check("report dialog");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Report a problem" })).toBeFocused();
    await check("device");
    await page.goto("/tickets/");
    await expect(page.getByRole("listitem").first()).toBeVisible();
    await check("tickets");
    await page.goto("/tickets/detail/?id=1");
    await expect(page.getByText("Audit trail")).toBeVisible();
    await check("ticket");
    await page.goto("/equipment/new/");
    await expect(page.getByLabel("Asset tag")).toBeVisible();
    await check("register");
  });
}

test("a printed tag never shows a status that could go out of date", async ({ page }) => {
  await signIn(page, "Ward staff", "/equipment/detail/?id=2");
  await expect(page.getByText("Ready to use", { exact: true }).last()).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("Scan before use")).toBeVisible();
  for (const status of await page.getByText("Ready to use").all()) await expect(status).toBeHidden();
});
