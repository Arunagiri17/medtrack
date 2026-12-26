import { expect, test, type Page } from "@playwright/test";

const ROLES = ["Ward staff", "Technician", "Admin"] as const;

async function signIn(page: Page, role: (typeof ROLES)[number]) {
  await page.goto("/login/");
  await page.getByRole("button", { name: `Continue as ${role}` }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("devices are ready to use");
}

/** Controls under 44px. A checkbox counts as its whole label. */
const smallTargets = (page: Page) =>
  page.locator("a, button, summary, select, textarea, input").evaluateAll((all) =>
    all
      .map((el) => (el.matches("[type=checkbox]") ? el.closest("label")! : el))
      .filter((el) => el.checkVisibility() && el.getBoundingClientRect().height < 43.5)
      .map((el) => `${el.textContent || el.getAttribute("aria-label")} ${el.getBoundingClientRect().height}`),
  );

for (const role of ROLES) {
  test(`${role}: every page has large targets and nothing hidden`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message)); // Includes hydration errors
    for (const path of ["/", "/login/"]) {
      await page.goto(path);
      expect.soft(await smallTargets(page), path).toEqual([]);
    }
    await signIn(page, role);
    for (const [path, ready] of [
      ["/dashboard/", "Needs attention"],
      ["/equipment/", "ICU-VEN-001"],
      ["/equipment/detail/?id=1", "Audit trail"],
      ["/tickets/", "Battery not holding charge"],
      ["/tickets/detail/?id=1", "Audit trail"],
      ["/equipment/new/", "Register"],
    ]) {
      await page.goto(path);
      await expect(page.locator("main").getByText(ready).first()).toBeVisible();
      await expect(page.getByText("Loading…")).toHaveCount(0);
      expect.soft(await smallTargets(page), path).toEqual([]);
      const layout = await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const fixed = [...document.querySelectorAll("body *")].filter(
          (el) => getComputedStyle(el).position === "fixed" && el.checkVisibility() && !el.matches("[role=status]"),
        );
        const top = Math.min(innerHeight, ...fixed.map((el) => el.getBoundingClientRect().top));
        const content = [...document.querySelectorAll("main a, main button, main p, main li")].filter(
          (el) => el.checkVisibility() && !fixed.some((bar) => bar.contains(el)),
        );
        return {
          hidden: Math.max(...content.map((el) => el.getBoundingClientRect().bottom)) > top,
          sideways: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect.soft(layout, path).toEqual({ hidden: false, sideways: false });
    }
    expect(errors).toEqual([]);
  });
}

test("sign-in tags are never cut off", async ({ page }) => {
  for (const [width, height] of [[320, 640], [390, 844], [820, 1100], [1024, 768], [1280, 720], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/login/");
    const tags = page.getByRole("region", { name: "Introduction" }).locator(".tag");
    await expect(tags).toHaveCount(3);
    const cut = await tags.evaluateAll((tags) =>
      tags.some((tag) => {
        const t = tag.getBoundingClientRect(), s = tag.closest("section")!.getBoundingClientRect();
        return t.left < s.left || t.right > s.right || t.top < s.top || t.bottom > s.bottom;
      }),
    );
    expect.soft(cut, `${width}px`).toBe(false);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "Continue as Admin" })).toBeInViewport({ ratio: 1 });
});

test("the dashboard starts with each role's own work", async ({ page }) => {
  const queues = {
    "Ward staff": ["Do not use these", "Your reports"],
    Technician: ["Assigned to you", "Waiting for a technician"],
    Admin: ["Waiting for a technician", "Being repaired"],
  };
  for (const role of ROLES) {
    await signIn(page, role);
    for (const name of queues[role]) await expect(page.getByRole("region", { name })).toBeVisible();
    await expect(page.getByRole("link", { name: "Find a device to report" })).toHaveCount(role === "Ward staff" ? 1 : 0);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("button", { name: "Continue as Admin" })).toBeVisible();
  }
});

test("a queue link opens the matching tickets", async ({ page }) => {
  await signIn(page, "Technician");
  await page.getByRole("region", { name: "Assigned to you" }).getByRole("link", { name: "Open tickets board" }).click();
  await expect(page.getByRole("button", { name: "Assigned to me" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /Low tidal volume alarm/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Keypad unresponsive/ })).toHaveCount(0);
});

test("equipment can be narrowed by department and cleared", async ({ page }) => {
  await signIn(page, "Ward staff");
  await page.goto("/equipment/");
  await page.getByRole("combobox", { name: "Department" }).selectOption("Theatre");
  await expect(page.getByText("2 devices")).toBeVisible();
  await page.reload();
  await expect(page.getByText("2 devices")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search" }).fill("ventilator");
  await expect(page.getByText("No devices match")).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(page.getByRole("link", { name: /ICU-VEN-001/ })).toBeVisible();
});

test("column names stay visible while the equipment list scrolls", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await signIn(page, "Admin");
  await page.setViewportSize({ width: 1440, height: 500 });
  await page.goto("/equipment/");
  await page.getByRole("link", { name: /RAD-XRY-001/ }).scrollIntoViewIfNeeded();
  const header = page.getByRole("region", { name: "Devices" }).getByText("Calibration", { exact: true }).first();
  await expect(header).toBeInViewport({ ratio: 1 });
});

test("fleet tiles never cut off a device name", async ({ page }) => {
  await signIn(page, "Admin");
  const cut = await page.locator("main h3 + ul a span").evaluateAll((all) => all.filter((el) => el.checkVisibility() && !el.matches(".sr-only") && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display === "block").map((el) => el.textContent));
  expect(cut).toEqual([]);
});

test("tickets can be searched and filtered by priority", async ({ page }) => {
  await signIn(page, "Admin");
  await page.goto("/tickets/?status=assigned");
  const board = page.getByRole("region", { name: "Being repaired" });
  await expect(board.getByRole("link", { name: /Keypad unresponsive/ })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search tickets" }).fill("icu-ven-001");
  await expect(board.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Low", exact: true }).click();
  await expect(board.getByText("No tickets match your search.")).toBeVisible();
});

test("the safety verdict and tag come before history on a phone", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile");
  await signIn(page, "Ward staff");
  await page.goto("/equipment/detail/?id=1");
  const verdict = page.getByRole("heading", { name: "Do not use: under repair" });
  await expect(verdict).toBeInViewport();
  await expect(page.getByRole("button", { name: "Report a problem" })).toBeInViewport({ ratio: 1 });
  const y = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!.y;
  const order = [await y(verdict), await y(page.locator(".tag")), await y(page.getByRole("button", { name: "Print tag" })), await y(page.getByRole("heading", { name: "Tickets" }))];
  expect(order).toEqual([...order].sort((a, b) => a - b));
});

test("an admin assigns, then changes the technician with a secondary action", async ({ page }, info) => {
  const title = `Loose cable ${info.project.name} ${Date.now()}`;
  await signIn(page, "Admin");
  await page.goto("/equipment/detail/?id=12");
  await page.getByRole("button", { name: "Report a problem" }).click();
  await page.getByLabel("What's wrong?").fill(title);
  await page.getByLabel("Details").fill("Lid sensor");
  await page.getByRole("button", { name: "Send report" }).click();
  await page.getByRole("link", { name: title }).click();
  await page.getByLabel("Technician").selectOption({ label: "Vikram Nair" });
  await page.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(page.locator("main button.button:visible")).toHaveText(["Mark as fixed"]);
  await page.getByRole("button", { name: "Change technician" }).click();
  await page.getByRole("dialog").getByLabel("Technician").selectOption({ label: "Leela Thomas" });
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Assigned to Leela Thomas")).toBeVisible();
});

test("an API failure explains itself and can be retried", async ({ page }) => {
  await signIn(page, "Admin");
  await page.route("**/api/tickets?*", (route) => route.abort());
  await page.goto("/tickets/");
  await expect(page.getByText("Can't reach the server")).toBeVisible();
  await page.unroute("**/api/tickets?*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Battery not holding charge")).toBeVisible();
});

test("the landing page answers its own question", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Yes. It's ready to use.")).toBeVisible();
  await expect(page.getByText("No. It's under repair.")).toBeVisible(); // Moves on by itself
  await page.getByRole("button", { name: "Pause animation" }).click();
  await page.waitForTimeout(4000);
  await expect(page.getByText("No. It's under repair.")).toBeVisible();
  await page.getByRole("button", { name: "Scan the patient monitor" }).click();
  await expect(page.getByText("Yes, but calibrate it soon.")).toBeVisible();
});

test("the demo opens from the landing page and signing out returns to the roles", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try the live demo" }).click();
  await expect(page).toHaveURL(/\/login\/$/);
  await page.getByRole("button", { name: "Continue as Technician" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login\/$/);
  await expect(page.getByRole("button", { name: "Continue as Admin" })).toBeVisible();
});

test("a report travels between the two phones and back", async ({ page }) => {
  await page.goto("/");
  const demo = page.getByRole("region", { name: /Break a ventilator/ });
  const meera = demo.getByRole("group", { name: "Meera Joseph's phone" }), vikram = demo.getByRole("group", { name: "Vikram Nair's phone" });
  await expect(meera).toContainText("Ready to use");
  await expect(vikram).toContainText("No tickets are waiting");
  await meera.getByRole("button", { name: "Report a problem" }).click();
  await expect(meera).toContainText("Do not use");
  await expect(vikram).toContainText("Alarm won't stop");
  await vikram.getByRole("button", { name: "Take this ticket" }).click();
  await expect(meera).toContainText("Vikram Nair is working on it");
  await vikram.getByRole("button", { name: "Mark as fixed" }).click();
  await expect(meera).toContainText("Ready to use");
  await meera.getByRole("button", { name: "Start again" }).click();
  await expect(meera.getByRole("button", { name: "Report a problem" })).toBeVisible();
});

test("the light and dark comparison follows the slider", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider", { name: "Compare light and dark mode" });
  await slider.focus();
  await slider.press("End");
  await expect(slider).toHaveValue("95");
  await expect(page.locator(".theme-dark")).toHaveCSS("clip-path", "inset(0px 0px 0px 95%)");
});

test("the header reaches every section and the menu works on a phone", async ({ page }, info) => {
  await page.goto("/");
  for (const [name, heading] of [["See it work", /Break a ventilator/], ["The app", /Every screen answers/], ["Questions", /Questions worth asking/]] as const) {
    if (info.project.name === "mobile") await page.getByRole("button", { name: "Open menu" }).click();
    const header = page.getByRole("banner");
    await header.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeInViewport({ ratio: 1 });
    await expect(header.getByRole("link", { name: "Sign in" })).toBeInViewport({ ratio: 1 });
    if (info.project.name === "mobile") await expect(header.getByRole("link", { name })).toBeHidden();
    else await expect(header.getByRole("link", { name })).toHaveAttribute("aria-current", "location");
  }
});

test("one question opens at a time", async ({ page }) => {
  await page.goto("/");
  const who = page.getByText("Ward staff check devices"), calibration = page.getByText("MedTrack warns you 30 days before");
  await expect(who).toBeVisible();
  await page.getByText("What if calibration runs out?").click();
  await expect(calibration).toBeVisible();
  await expect(who).toBeHidden();
});

test("the landing page fits every width", async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), `${width}px`).toBe(false);
  }
});

test("very long names never push a page or a dialog sideways", async ({ page }, info) => {
  await signIn(page, "Admin");
  const tag = `LONG-${info.project.name}-${Date.now()}`.slice(0, 40).toUpperCase();
  const created = await page.request.post("/api/equipment", {
    data: {
      asset_tag: tag, name: `Portable ultrasound ${"Electroencephalography".repeat(4)}`.slice(0, 100), category: "Imaging", manufacturer: "Flowmed", model: "S1",
      serial_number: "SN1", department: "ICU", last_calibrated_on: "2026-12-01", calibration_interval_days: 180,
    },
  });
  expect(created.status(), await created.text()).toBe(201);
  const { id } = await created.json();
  const reported = await page.request.post("/api/tickets", { data: { equipment_id: id, title: "Overheats".repeat(12), description: "Fault".repeat(60), priority: "low", out_of_service: false } });
  expect(reported.status(), await reported.text()).toBe(201);
  const ticket = await reported.json();

  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  for (const width of [320, info.project.name === "mobile" ? 412 : 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/dashboard/", "/equipment/", "/tickets/", `/tickets/detail/?id=${ticket.id}`, `/equipment/detail/?id=${id}`]) {
      await page.goto(path);
      await expect(page.locator("main").getByText(/LONG-|Overheats/).filter({ visible: true }).first()).toBeVisible();
      expect.soft(await sideways(), `${path} at ${width}px`).toBe(false);
    }
    for (const name of ["Report a problem", "Record service", "Retire device"]) {
      await page.getByRole("button", { name }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      const fit = await dialog.evaluate((el) => {
        const box = el.getBoundingClientRect(), title = el.querySelector("h2")!.getBoundingClientRect(), x = el.querySelector("[aria-label=Close]")!.getBoundingClientRect();
        return { scrolls: el.scrollWidth > el.clientWidth, closeVisible: x.right <= box.right && title.right <= x.left + 1, padding: parseFloat(getComputedStyle(el).paddingLeft) };
      });
      expect.soft(fit, `${name} at ${width}px`).toEqual({ scrolls: false, closeVisible: true, padding: 24 });
      if (name === "Report a problem") await page.screenshot({ path: info.outputPath(`dialog-${width}.png`) });
      await page.keyboard.press("Escape");
    }
  }
});
