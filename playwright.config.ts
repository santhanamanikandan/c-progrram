import {
  defineConfig,
  devices,
  type ReporterDescription,
} from "@playwright/test";
import { EnvironmentConfig } from "./environments/EnvironmentConfig";

const env = new EnvironmentConfig();
const isCI = Boolean(process.env.CI);

/**
 * true writes the Excel report. false leaves the Excel files unchanged.
 * Set EXCEL_UPDATE=true in the environment to write it for one run.
 */
const excelUpdate = process.env.EXCEL_UPDATE === "true";
/**
 * true adds Playwright's own per-test screenshot as well. The mandatory
 * end-of-test "evidence" screenshot (fixtures/base.fixture.ts, using
 * utils/ScreenshotUtility.ts) is always captured and always reaches Allure
 * and the Excel report, whatever this flag says.
 */
const screenshot = false;

const reporters: ReporterDescription[] = [
  ["list"],
  ["html", { outputFolder: "playwright-report", open: "never" }],
  ["junit", { outputFile: "test-results/junit-results.xml" }],
];

try {
  require.resolve("allure-playwright");
  reporters.push([
    "allure-playwright",
    { outputFolder: "allure-results", detail: true, suiteTitle: false },
  ]);
} catch {
  // Allure is enabled automatically after npm install adds allure-playwright.
}

if (excelUpdate) {
  reporters.push([
    "./reporters/excelScreenshotReporter.ts",
    // The evidence screenshot is mandatory, so the Excel report always embeds it.
    { screenshot: true },
  ]);
}

export default defineConfig({
  timeout: 60_000,
  expect: { timeout: 30_000 },
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : 2,
  reporter: reporters,

  use: {
    baseURL: env.adminBaseUrl,
    headless: isCI,
    trace: "retain-on-failure",
    screenshot: "on",
    video: "retain-on-failure",
    ignoreHTTPSErrors: true,
    viewport: { width: 1920, height: 1080 },
    launchOptions: {
      args: ["--window-size=1920,1080", "--window-position=0,0"],
    },
  },

  projects: [
    {
      name: "admin-auth-setup",
      testMatch: /.*admin\.auth\.setup\.ts/,
    },
    {
      name: "applications-auth-setup",
      testMatch: /.*applications\.auth\.setup\.ts/,
      dependencies: ["admin-auth-setup"],
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/admin.json",
      },
    },
    {
      name: "tenant-auth-setup",
      testMatch: /.*tenant\.auth\.setup\.ts/,
    },
    {
      name: "userstory-admin",
      // tests/userstory/admin specs share the Admin login saved by admin-auth-setup.
      testMatch: /userstory\/admin\/.*\.spec\.ts/,
      dependencies: ["admin-auth-setup"],
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/admin.json",
      },
    },
    {
      name: "userstory-external",
      // Only the External login runs for External user stories.
      testMatch: /userstory\/external\/.*\.spec\.ts/,
      dependencies: ["external-auth-setup"],
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/external.json",
      },
    },
    {
      name: "userstory-tenant",
      testMatch: /userstory\/tenant\/.*\.spec\.ts/,
      dependencies: ["tenant-auth-setup"],
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/tenant.json",
      },
    },
    {
      name: "admin-chromium",
      testMatch: [
        /admin(?:HomeModule|Modules)\.spec\.ts/,
        /NotificationTabmodule\.spec\.ts/,
        /adminuserHomepagemodule\.spec\.ts/,
        /bascserviesmodule\.spec\.ts/,
      ],
      dependencies: ["admin-auth-setup"],
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/admin.json",
      },
    },
    {
      name: "tenant-login-chromium",
      testMatch: /tenantUser(?:Login)?\.spec\.ts/,
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: { cookies: [], origins: [] },
      },
    },
    {
      name: "external-login-chromium",
      testMatch: [/External_userlogin\.spec\.ts/, /externaluserlogin\.spec\.ts/],
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: { cookies: [], origins: [] },
      },
    },
    {
      name: "admin-login-chromium",
      testMatch: /adminUserLogin\.spec\.ts/,
      // Login cases must start without cookies or web/session storage.
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: { cookies: [], origins: [] },
      },
    },
    {
      name: "applications-chromium",
      testMatch: /(?:adminAppModule|applicationContacts|contacts\.explore)\.spec\.ts/,
      dependencies: ["applications-auth-setup"],
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/applications.json",
      },
    },
    {
      name: "external-auth-setup",
      testMatch: /.*external\.auth\.setup\.ts/,
    },
    {
      name: "external-user-forms",
      // tests/forms/external*myself and external*onbehalfother log in once
      // through external-auth-setup, then every spec reuses .auth/external.json.
      testMatch: /forms\/external.*(?:myself|onbehalfother)\.spec\.ts/,
      dependencies: ["external-auth-setup", "admin-auth-setup"],
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/external.json",
      },
    },
    {
      name: "external-chromium",
      // Historic and Basic Needs forms use their own direct-login project.
      testMatch: /external(?!(?:Historic|BasicNeeds)).*\.spec\.ts/,
      testIgnore: [/externaluserlogin\.spec\.ts/i, /userstory\//, /forms\//],
      dependencies: ["external-auth-setup"],
      // All external tests reuse one authenticated user's server/session state.
      // Keep the functional flows sequential so two forms cannot overwrite each other.
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/external.json",
      },
    },
    {
      name: "external-form-filling",
      testMatch:
        /external(?:Historic|BasicNeeds)(?:ApplyingForMyself|Representative(?:App)?)\.spec\.ts/,
      // Individual form tests log in at ExternalUserUrl and do not restore
      // cookies or session storage from the local .auth files.
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        // Explicit empty state: never load cookies or web storage from .auth.
        storageState: { cookies: [], origins: [] },
      },
    },
    {
      name: "external-form-data-10",
      testMatch: /externalHistoric.*10Data\.spec\.ts/,
      // Bulk Historic form tests also log in directly for each fresh test.
      fullyParallel: false,
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        storageState: { cookies: [], origins: [] },
      },
    },
    {
      name: "chromium",
      // Basic Needs reads the reference, then opens the saved Administrator session.
      dependencies: ["admin-auth-setup"],
      testIgnore: [
        /.*admin\.auth\.setup\.ts/,
        /.*applications\.auth\.setup\.ts/,
        /admin(?:Home|App)Module\.spec\.ts/,
        /adminModules\.spec\.ts/,
        /NotificationTabmodule\.spec\.ts/,
        /adminuserHomepagemodule\.spec\.ts/,
        /bascserviesmodule\.spec\.ts/,
        /adminUserLogin\.spec\.ts/,
        /External_userlogin\.spec\.ts/,
        /tenantUser(?:Login)?\.spec\.ts/,
        /historicProviderUser\.spec\.ts/,
        /external.*\.spec\.ts/,
        /userstory\/.*\.spec\.ts/,
        /.*external\.auth\.setup\.ts/,
        /.*tenant\.auth\.setup\.ts/,
      ],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
