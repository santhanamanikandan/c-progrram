# ICM Automation User Guide

This guide is for **new users**. It tells you what to do, in order, from a clean
PC to your first green test run. For framework design details, see `README.md`.

---

## Before you start

You need:

1. **Node.js** (LTS) installed
2. Access to this repo folder: `automation`
3. ICM portal URLs and test accounts (Admin, External, Tenant, Supervisor)
4. PowerShell opened in the **project root** (the folder that contains
   `package.json`)

Check you are in the right folder:

```powershell
pwd
# Expect something like: ...\automation
dir package.json
```

---

## 1. First-time setup (do this once)

### Step 1 — Install packages

```powershell
npm ci
```

### Step 2 — Install Chromium for Playwright

```powershell
npx playwright install chromium
```

### Step 3 — Create your local secrets file

```powershell
node tests/EncryptEnvironmentPasswords.js
```

What you do:

1. Type Admin username, then Admin password (password is hidden)
2. Type Tenant username and password
3. Type External username and password

The script creates `environments/.env.local` with passwords encoded (Base64).

### Step 4 — Fill the rest of `.env.local`

Open `environments/.env.local` and set:

| Key | What to put |
| --- | --- |
| `ADMIN_BASE_URL` | Admin / ICM app base URL |
| `ADMIN_LOGIN_PATH` | usually `/login` |
| `EXTERNAL_USER_URL` | External Portal login URL |
| `TENANT_URL` | Tenant portal URL |
| `ANONYMOUS_USER_URL` | Anonymous / public form URL |
| `SUPERVISOR_USERNAME` / `SUPERVISOR_PASSWORD` | Supervisor account (needed for fullflow) |
| `ADMIN_APPLICATION_*` | Stable seeded Applications values for your env |

Do **not** share or commit `.env.local`.

Copy for another environment (optional):

```powershell
Copy-Item environments/.env.local environments/.env.qa
$env:TEST_ENV = "qa"
```

### Step 5 — Check the project compiles

```powershell
npm run validate
```

If this fails, fix lint/type errors before running tests.

---

## 2. How to run tests (day to day)

### What you do every time

1. Open PowerShell in the project root
2. (Recommended on this PC) point Playwright at your installed browsers
3. Optionally turn Excel screenshot updates on
4. Run the command for the suite you want
5. Wait for Pass/Fail in the terminal
6. Open Excel / HTML / Allure if you need the report

Set these for most local runs (especially in Cursor):

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
```

### Common commands

| What you want | What you run |
| --- | --- |
| Everything configured | `npm test` |
| Admin Home + Applications | `npm run test:admin` |
| Admin Home only | `npm run test:admin:home` |
| Admin Applications only | `npm run test:admin:applications` |
| Watch Admin in a visible browser | `npm run test:admin:headed` |
| External portal tests | `npm run test:external` |
| External form filling (myself / on behalf) | `npm run test:external-user-forms` |
| User story folder | `npm run test:userstory` |
| Smoke tag only | `npm run test:smoke` |
| Regression tag only | `npm run test:regression` |
| Full lifecycle `TC_FULL_001`–`006` | see [section 8](#8-full-application-to-case-lifecycle-fullflowspects) |
| Module single end-to-end | see [section 9](#9-module-end-to-end-testsmoduleendtoendflowspects) |

### Run one file

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
npx playwright test tests/forms/externalBasicNeedsmyself.spec.ts --project=external-user-forms
```

### Slow internet

Use a longer timeout (example: 30 minutes per test):

```powershell
npx playwright test tests/fullflow.spec.ts --timeout=1800000
```

---

## 3. See results after a run

### Terminal

Pass = `ok`, Fail = `x`. Failed tests print the error and a path under
`test-results/` (screenshot / video / trace).

### Excel (with screenshots)

When `$env:EXCEL_UPDATE = "true"` (or `excelUpdate` is true in
`playwright.config.ts`), the run updates:

```text
outputs/Test_Run_Report.xlsx
outputs/manual-test-cases/<same path as the spec>.xlsx
```

Examples:

```text
outputs/manual-test-cases/fullflow.xlsx
outputs/manual-test-cases/Module/endtoendflow.xlsx
outputs/manual-test-cases/LoginUser/externaluserlogin.xlsx
```

**Close the Excel file before the run ends.** If it is open, the reporter
writes `<name>.latest.xlsx` instead.

Columns include TC ID, Scenario, Steps, Pass/Fail, and an embedded evidence
screenshot.

### HTML report

```powershell
npm run report
```

### Allure report

```powershell
npm run allure:report
```

---

## 4. Login runs only once (what that means for you)

You usually **do not** type login in each test.

1. Playwright runs an auth setup first (`tests/auth/*.auth.setup.ts`)
2. It saves session files under `.auth/`
3. Later tests reuse those files

Examples:

```text
.auth/admin.json
.auth/admin-session.json
.auth/external.json
.auth/external-session.json
```

If a test opens the login page instead of Home:

1. Delete the `.auth` folder (or the portal files inside it)
2. Run the suite again (setup will recreate the session)

Refresh all logins only:

```powershell
npx playwright test tests/auth --workers=1
```

---

## 5. Playwright Codegen (record clicks → copy locators)

Use Codegen when you need **new locators** for a page you are automating.
Codegen opens a browser, records what you click, and shows Playwright code.
You copy useful locators into this project’s page objects / specs — you do
**not** paste the whole raw recording as the final test.

### Step 1 — Start Codegen against a portal URL

Replace the URL with your env (from `.env.local`):

```powershell
# External Portal login
npx playwright codegen "https://YOUR-EXTERNAL-LOGIN-URL"

# Admin / ICM app
npx playwright codegen "https://YOUR-ADMIN-BASE-URL/login"

# Start on a blank page, then navigate yourself
npx playwright codegen
```

Optional: save the recording to a file while you work:

```powershell
npx playwright codegen "https://YOUR-ADMIN-BASE-URL/login" -o codegen-temp.spec.ts
```

Delete `codegen-temp.spec.ts` when you are done. Do not commit temporary
codegen files.

### Step 2 — What you do in the Codegen window

1. Sign in (if needed)
2. Click through the real user path (buttons, menus, forms)
3. Watch the Playwright Inspector show generated lines such as:

```ts
await page.getByRole("button", { name: "Login" }).click();
await page.getByRole("textbox", { name: "Email" }).fill("user@example.com");
await page.getByRole("link", { name: "Claims", exact: true }).click();
```

4. Prefer **role / label / text** locators from Codegen
5. Avoid fragile CSS like long `div > div > span` chains when a role exists

### Step 3 — Put locators into this framework

| Put locators here | Put the scenario here |
| --- | --- |
| `pages/...` or `pages/locators/...` | `tests/.../*.spec.ts` |
| User story: `pages/userstory/...Page.ts` | `tests/userstory/.../*.spec.ts` |

Pattern:

1. Create / update the page object with locators from Codegen
2. Write `test.step(...)` actions in the spec (or call page methods)
3. Reuse existing helpers when possible (`LoginUtility`, `openAdminFromAuth`,
   form pages under `pages/forms`)

### Step 4 — Useful Codegen options

```powershell
# Visible browser size
npx playwright codegen --viewport-size=1920,1080 "https://YOUR-URL"

# Target device emulation (example)
npx playwright codegen --device="Desktop Chrome" "https://YOUR-URL"

# Language (this repo uses TypeScript)
npx playwright codegen --target=typescript "https://YOUR-URL"
```

### Step 5 — After recording

1. Stop Codegen
2. Run your new / updated spec once headed if helpful:

```powershell
npx playwright test path\to\your.spec.ts --headed --timeout=1800000
```

3. Then run normally with Excel if needed:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
npx playwright test path\to\your.spec.ts --timeout=1800000
```

---

## 6. Create a user story test

What you do:

```powershell
npm run create:userstory
```

Or in one line:

```powershell
npm run create:userstory -- external US-142 "Submit Historic Abuse and Neglect form"
```

- First word = portal: `admin`, `external`, or `tenant`
- Add `--cases 5` for five empty cases (`TC_US142_01`, …)

It creates:

```text
tests/userstory/external/US-142-....spec.ts
pages/userstory/US142....Page.ts
testData/userstory/US142....Data.ts
```

Then you:

1. Open the spec and write steps inside each empty `test(...)`
2. Add locators (Codegen helps) to the page file
3. Add data values to the data file
4. Run with the matching project:

```powershell
npx playwright test tests/userstory/external/US-142-submit-historic-abuse-and-neglect-form.spec.ts --project=userstory-external
```

If an External story also needs Admin via `openAdminFromAuth`, run Admin auth
once first:

```powershell
npx playwright test --project=admin-auth-setup
```

---

## 7. Do not commit or share

```text
.auth/
environments/.env.*
node_modules/
allure-results/
allure-report/
playwright-report/
test-results/
screenshots/
outputs/
codegen-temp.spec.ts   (any temporary Codegen dump)
```

`environments/.env.example` is the empty template and can stay in Git.

---

## 8. Full Application-to-Case lifecycle (`tests/fullflow.spec.ts`)

Covers the ICM journey from `elvi-icm-userguide`:

Application → Intake → Claim Referral → Case → Review → Approval → Completed

Six serial cases share ids in `.auth/fullflow-state.json`:

| TC ID | What it does |
| --- | --- |
| `TC_FULL_001` (`@smoke`) | External submits Basic Needs on behalf of someone else → `reference` |
| `TC_FULL_002` | Supervisor allocates to Case Worker Baskar M |
| `TC_FULL_003` | Intake, documents, client, refer claim → `PSR...` |
| `TC_FULL_004` | Accept claim, create Case, submit for Review → `CASE-...` |
| `TC_FULL_005` | Supervisor Review Report → Send for Approval |
| `TC_FULL_006` | Approve Case; External shows `Completed` |

### What you run

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
npx playwright test tests/fullflow.spec.ts --timeout=1800000
```

Excel: `outputs/manual-test-cases/fullflow.xlsx`  
Close that file before the run finishes.

### Re-run only a failed case

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
npx playwright test tests/fullflow.spec.ts --grep "TC_FULL_004" --timeout=1800000
```

Delete `.auth/fullflow-state.json` when you want a brand-new application from
`TC_FULL_001`.

---

## 9. Module end-to-end (`tests/Module/endtoendflow.spec.ts`)

Same business journey as fullflow, but **one** Playwright test:

```text
External Basic Needs through claim acceptance, case review, and approval
```

### What you run

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
npx playwright test tests/Module/endtoendflow.spec.ts --project=chromium --timeout=1800000
```

Excel: `outputs/manual-test-cases/Module/endtoendflow.xlsx`

Skip Admin auth setup only if `.auth/admin.json` is still valid:

```powershell
npx playwright test tests/Module/endtoendflow.spec.ts --project=chromium --no-deps --timeout=1800000
```

Prefer **`tests/fullflow.spec.ts`** for numbered cases and failed-stage re-runs.
Use the Module file for one smoke-style Module path.

---

## Quick troubleshooting

| Problem | What you do |
| --- | --- |
| Browser executable missing | Set `$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"` then retry; or run `npx playwright install chromium` |
| Stuck on login page | Delete `.auth` and re-run |
| Excel not updated | Set `$env:EXCEL_UPDATE = "true"` and **close** the open `.xlsx` |
| Timeout on slow network | Add `--timeout=1800000` |
| Need new button/field locators | Use [Codegen](#5-playwright-codegen-record-clicks--copy-locators), then paste into page objects |
| `npx` blocked by PowerShell policy | Use `npx.cmd` instead of `npx` |
