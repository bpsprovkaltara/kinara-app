/**
 * Masuk lewat Accounts di peramban sungguhan: tab baru, penutupan otomatis, dan
 * jalan keluar saat peramban menahannya. Aturan servernya diuji di
 * `tests/integration/api/accounts-sso-http.test.ts`.
 */
import path from "node:path";
import { expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import { SSO_NO_ACCESS_MESSAGE } from "../../src/shared/config/accounts-sso";
import { expectNoSeriousA11yViolations } from "./accessibility";
import { TEST_PASSWORD } from "./roles";

type AkunGoogle = "google-pegawai" | "google-tanpa-akses";
const DIR = path.join(__dirname, "../..", "test-results", "sso-screenshots");

const test = base.extend({
  baseURL: `http://localhost:${process.env.E2E_SSO_PORT}`,
  // Google memutus `window.opener` lewat COOP; halaman tiruannya harus melakukan hal yang sama.
  context: async ({ context }, jalankan) => {
    await context.route("https://accounts.google.com/**", (route) => {
      const url = new URL(route.request().url());
      const tautan = (["google-pegawai", "google-tanpa-akses"] satisfies AkunGoogle[]).map((akun) => {
        const kembali = new URL(url.searchParams.get("redirect_uri")!);
        kembali.searchParams.set("code", akun);
        kembali.searchParams.set("state", url.searchParams.get("state")!);
        return `<p><a href="${kembali.href.replaceAll("&", "&amp;")}">${akun}</a></p>`;
      });
      return route.fulfill({
        contentType: "text/html",
        headers: { "cross-origin-opener-policy": "same-origin" },
        body: tautan.join(""),
      });
    });
    await jalankan(context);
  },
});

const tombolSso = (page: Page) => page.getByRole("button", { name: "Masuk dengan SSO BPS Kaltara" });

async function bukaTabAccounts(page: Page): Promise<Page> {
  const tab = page.waitForEvent("popup");
  await tombolSso(page).click();
  return tab;
}
async function keGoogle(tab: Page): Promise<void> {
  await tab.getByRole("button", { name: "Masuk dengan Google" }).click();
  await tab.getByRole("link", { name: "google-pegawai" }).waitFor();
}
const pilihAkun = (tab: Page, akun: AkunGoogle) => tab.getByRole("link", { name: akun }).click({ noWaitAfter: true });

/** Masuk di tab yang sama, tanpa tab baru. */
async function masuk(page: Page, tujuan: string): Promise<void> {
  await page.goto(`/auth/sso/start?mode=redirect&next=${encodeURIComponent(tujuan)}`);
  await keGoogle(page);
  await pilihAkun(page, "google-pegawai");
  await expect(page).toHaveURL((url) => url.pathname === tujuan);
}
const cookieSesi = async (context: BrowserContext) =>
  (await context.cookies()).filter((cookie) => cookie.name.includes("session-token"));

test("tab baru menutup diri dan tab awal membuka alamat yang diminta", async ({ page, context }) => {
  await page.goto("/proyek");
  await expect(page).toHaveURL(/\/login\?next=%2Fproyek$/);
  await expectNoSeriousA11yViolations(page);

  const tab = await bukaTabAccounts(page);
  await expect(page.getByRole("status")).toContainText("Selesaikan proses masuk di tab baru.");
  await keGoogle(tab);
  expect(await tab.evaluate(() => window.opener === null)).toBe(true);

  const tertutup = tab.waitForEvent("close");
  await pilihAkun(tab, "google-pegawai");
  await tertutup;
  await expect(page).toHaveURL((url) => url.pathname === "/proyek");
  await expect(page.getByRole("navigation").first()).toBeVisible();
  expect(context.pages()).toEqual([page]);
  expect(await cookieSesi(context)).toHaveLength(1);
});

test("sesi Accounts yang masih ada langsung membuka aplikasi tanpa klik", async ({ page, context }) => {
  await masuk(page, "/proyek");
  await context.clearCookies({ name: /session-token/ });
  await page.goto("/task");
  await expect(page).toHaveURL((url) => url.pathname === "/task");
  expect(await cookieSesi(context)).toHaveLength(1);
});

test("tautan Masuk di halaman depan memakai sesi Accounts yang masih ada", async ({ page, context }) => {
  await masuk(page, "/proyek");
  await context.clearCookies({ name: /session-token/ });
  await page.goto("/");
  await page.getByRole("link", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/task");
  expect(await cookieSesi(context)).toHaveLength(1);
});

test("tab baru yang diblokir diganti perpindahan di tab yang sama", async ({ page, context }) => {
  await page.addInitScript(() => {
    window.open = () => null;
  });
  await page.goto("/login?next=%2Ftask");
  await tombolSso(page).click();
  await keGoogle(page);
  await pilihAkun(page, "google-pegawai");
  await expect(page).toHaveURL((url) => url.pathname === "/task");
  expect(context.pages()).toHaveLength(1);
});

test("tab awal yang sudah ditutup digantikan tab baru", async ({ page }) => {
  await page.goto("/login?next=%2Ftask");
  const tab = await bukaTabAccounts(page);
  await keGoogle(tab);
  await page.close();
  await pilihAkun(tab, "google-pegawai");
  await expect(tab).toHaveURL((url) => url.pathname === "/task");
});

test("tab yang tidak bisa menutup diri memberi tahu, tanpa aplikasi kembar", async ({ page, context }) => {
  await context.addInitScript(() => {
    window.close = () => {};
  });
  await page.goto("/login?next=%2Ftask");
  const tab = await bukaTabAccounts(page);
  await keGoogle(tab);
  await pilihAkun(tab, "google-pegawai");
  await expect(page).toHaveURL((url) => url.pathname === "/task");
  await expect(tab.getByRole("heading", { name: "Berhasil masuk" })).toBeVisible();
  await expect(tab).toHaveURL(/\/auth\/sso\/complete\?/);
  await expectNoSeriousA11yViolations(tab);
  await tab.screenshot({ path: path.join(DIR, "sso-tab-tertahan.png") });
});

test("akun tanpa akses dijelaskan hanya di tab yang memulai", async ({ page, context }) => {
  await page.goto("/login?next=%2Ftask");
  const lain = await context.newPage();
  await lain.goto("/login");
  const tab = await bukaTabAccounts(page);
  await keGoogle(tab);
  const tertutup = tab.waitForEvent("close");
  await pilihAkun(tab, "google-tanpa-akses");
  await tertutup;
  await expect(page.getByText(SSO_NO_ACCESS_MESSAGE)).toBeVisible();
  await expect(tombolSso(page)).toBeEnabled();
  await expectNoSeriousA11yViolations(page);
  await page.screenshot({ path: path.join(DIR, "sso-tanpa-akses.png") });
  await expect(lain.getByText(SSO_NO_ACCESS_MESSAGE)).toHaveCount(0);
  expect(await cookieSesi(context)).toHaveLength(0);
});

test("dua halaman masuk ikut terbuka setelah satu login", async ({ page, context }) => {
  await page.goto("/login?next=%2Ftask");
  const kedua = await context.newPage();
  await kedua.goto("/login?next=%2Fproyek");
  const tabSatu = await bukaTabAccounts(page);
  await keGoogle(tabSatu);
  const tabDua = await bukaTabAccounts(kedua);
  await keGoogle(tabDua);
  // Accounts hanya mengingat halaman Google yang terakhir dibuka; yang lebih lama ditolaknya.
  await pilihAkun(tabDua, "google-pegawai");
  await expect(page).toHaveURL((url) => url.pathname === "/task");
  await expect(kedua).toHaveURL((url) => url.pathname === "/proyek");
});

test("keluar mengakhiri sesi Accounts juga", async ({ page, context }) => {
  await masuk(page, "/proyek");
  await page.locator('[data-slot="sidebar-account"]').getByRole("button").click();
  await page.getByRole("menuitem", { name: "Keluar" }).click();
  await expect(page).toHaveURL(/\/login\?logged_out=1$/);
  expect(await cookieSesi(context)).toHaveLength(0);
  await page.goto("/proyek");
  await expect(page).toHaveURL(/\/login\?next=%2Fproyek$/);
  const tab = await bukaTabAccounts(page);
  await expect(tab.getByRole("button", { name: "Masuk dengan Google" })).toBeVisible();
});

test("akses admin darurat membuka formulir kata sandi", async ({ page }) => {
  await page.goto("/login?next=%2Fproyek");
  await page.getByRole("link", { name: "Akses admin darurat" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/local=1/);
  await page.getByLabel("Email").fill("pegawai2@test.local");
  await page.locator("input#password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page.getByText("Email atau password salah. Silakan coba lagi.")).toBeVisible();

  await page.getByLabel("Email").fill("superadmin@test.local");
  await page.locator("input#password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/proyek");
});

test("aplikasi ponsel /m dibuka lewat SSO", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/m");
  await expect(page).toHaveURL(/\/login\?next=%2Fm$/);
  const tab = await bukaTabAccounts(page);
  await keGoogle(tab);
  await pilihAkun(tab, "google-pegawai");
  await expect(page).toHaveURL((url) => url.pathname === "/m");
  await expect(page.getByRole("heading", { level: 1, name: "Hari ini" })).toBeVisible();
});

test("tautan Kebijakan Privasi di halaman masuk bisa dibuka tanpa sesi", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Kebijakan Privasi" }).click();
  await expect(page).toHaveURL(/\/kebijakan-privasi$/);
});

for (const [nama, viewport] of [
  ["ponsel", { width: 390, height: 844 }],
  ["desktop", { width: 1440, height: 900 }],
] as const) {
  test(`tampilan halaman masuk di ${nama}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/login");
    await expect(tombolSso(page)).toBeInViewport();
    await expect(page.getByRole("link", { name: "Akses admin darurat" })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await expectNoSeriousA11yViolations(page);
    await page.screenshot({ path: path.join(DIR, `sso-login-${nama}.png`) });
  });
}
