# ICM Playwright Automation Framework

A Playwright and TypeScript test framework for the ICM Admin, External,
Anonymous and Tenant portals.

## Encode environment passwords

`tests/EncryptEnvironmentPasswords.js` creates `environments/.env.local` with
Base64 passwords so the real password is not stored in that file.

### Why

Admin, Tenant and External tests need a username and password. Those values
belong in `environments/.env.local`, which Git ignores. The script copies
`environments/.env.example` and writes the usernames as you type them. It
stores `ADMIN_PASSWORD`, `TENANT_PASSWORD` and `EXTERNAL_PASSWORD` as Base64.
A value that is already Base64 is left unchanged.

At login, `utils/EncryptionUtility.ts` turns that Base64 value back into the
password. `utils/LoginUtility.ts` then uses the plain text for Microsoft
sign-in and for the External Portal login form. The env file keeps the
encoded value.

### How to run

From the project root, in a real terminal:

```powershell
node tests/EncryptEnvironmentPasswords.js
```

The script asks for the Admin, Tenant and External username, then the matching
password without showing it. Press Ctrl+C to cancel. It writes
`environments/.env.local` and prints
`Created environments/.env.local with encoded passwords.`

Running it again replaces `.env.local`. Re-apply any URL or
`ADMIN_APPLICATION_*` edits afterwards. The script only writes
`environments/.env.local`. For another environment, copy that file and select
it:

```powershell
Copy-Item environments/.env.local environments/.env.qa
$env:TEST_ENV = "qa"
```

## Framework design

- Page Object Model for UI locators and reusable actions
- Shared Base, Admin and External fixtures for configuration, authentication,
  test data and screenshots
- Admin fixture with reusable cookie, local-storage and session-storage state
- Environment-specific configuration without committed credentials
- Base64-encoded Admin, Tenant and External passwords in the local env file
- Strict TypeScript and ESLint validation
- HTML, JUnit, Allure and Excel reporting
- `utils/ScreenshotUtility.ts` attaches a full-page PNG to each test
- One Excel workbook per spec, with the evidence screenshot in each row
- Failure-context JSON attachment for failed tests
- `test.step` reporting with step-end screenshots for the end-to-end flow
- Serial full Application-to-Case lifecycle in `tests/fullflow.spec.ts`
  (`TC_FULL_001`–`TC_FULL_006`), with shared state in `.auth/fullflow-state.json`
- Module single-test end-to-end in `tests/Module/endtoendflow.spec.ts`
- Test tags for smoke, regression, navigation and end-to-end execution

## First-time setup

```powershell
npm ci
npx playwright install chromium
```

Create the local env file with encoded passwords. See
[Encode environment passwords](#encode-environment-passwords):

```powershell
node tests/EncryptEnvironmentPasswords.js
```

Then set the portal URLs and the Admin Applications values in
`environments/.env.local`. Point `ADMIN_APPLICATION_*` at stable seeded records
in each environment; do not rely on production-like data remaining unchanged.
The file is ignored by Git and must not be shared. Tests read portal URLs only
from `environments/.env.local` (or the file selected with `TEST_ENV`).
`environments/.env.example` is the Git template and is not used at runtime.

## Validation

```powershell
npm run validate
```

This runs ESLint followed by the TypeScript compiler.

## Run tests

```powershell
# All configured projects
npm test

# Admin Home and Admin Applications using reusable authentication
npm run test:admin

# Individual Admin modules
npm run test:admin:home
npm run test:admin:applications

# External portal modules through the authenticated External fixture
npm run test:external

# External form specs: one login, then every form reuses it
npm run test:external-user-forms

# User story specs under tests/userstory
npm run test:userstory

# Full Application-to-Case lifecycle (TC_FULL_001–006) with Excel screenshots
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
npx playwright test tests/fullflow.spec.ts --timeout=1800000

# Module single-test end-to-end (same journey, one Playwright test)
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
npx playwright test tests/Module/endtoendflow.spec.ts --project=chromium --timeout=1800000

# Tagged suites
npm run test:smoke
npm run test:regression
```

`npm run test:admin:applications` automatically removes prior generated
Allure, Playwright and JUnit results before starting. This keeps the report
limited to the current execution and prevents stale dependency-skipped records
from appearing without screenshots.

Use `npm run test:admin:headed` when you want to watch Admin tests locally.

## Admin authentication setup

`tests/auth/admin.auth.setup.ts` signs in to the Admin portal once and saves
that session for the Admin tests.

### Why

Microsoft sign-in is slow, and repeating it in every Admin test makes the run
longer and more likely to fail on the login page. This setup logs in one time.
Later tests start in a new browser context that is already signed in.

Playwright's storage state keeps cookies and local storage. This app also
keeps session data in `sessionStorage`, which that file does not include. The
setup therefore writes two files:

```text
.auth/admin.json
.auth/admin-session.json
```

Both are ignored by Git. They hold a live session and must not be shared.

### How it runs

The `admin-auth-setup` project in `playwright.config.ts` matches
`tests/auth/admin.auth.setup.ts`. These projects depend on it, so Playwright
runs the setup before their tests:

```text
admin-chromium              Admin Home (`npm run test:admin:home`)
applications-auth-setup     Applications session, used by Admin Applications
```

`npm run test:admin` runs both Admin Home and Admin Applications, so the setup
runs first there as well. Run the setup on its own with:

```powershell
npx playwright test tests/auth/admin.auth.setup.ts --project=admin-auth-setup
```

The setup allows seven minutes. It reads `ADMIN_BASE_URL`, `ADMIN_LOGIN_PATH`,
`ADMIN_USERNAME` and `ADMIN_PASSWORD` from the env file.
`utils/LoginUtility.ts` decodes the Base64 password and completes Microsoft
sign-in. After the page has left `/login`, it saves cookies and local storage
to `.auth/admin.json` and session storage to `.auth/admin-session.json`.

`admin-chromium` loads `.auth/admin.json` as its storage state.
`fixtures/admin.fixture.ts` restores `.auth/admin-session.json` before it
opens the Admin home page.

## Authentication

The `admin-auth-setup` and `applications-auth-setup` projects log in once and
create module-specific state:

```text
.auth/admin.json
.auth/admin-session.json
.auth/applications.json
.auth/applications-session.json
```

The Admin and Applications fixtures restore both browser and session storage
before their tests. This avoids repeating Microsoft login while keeping each
test in a new browser context.

External login is `tests/auth/external.auth.setup.ts`. Tenant login is
`tests/auth/tenant.auth.setup.ts`. Each one writes `.auth/<portal>.json` and
`.auth/<portal>-session.json`. A user story can do the same in one line from
`tests/all_import.spsc.ts`:

```ts
await signIn(page, context, "admin");
await signIn(page, context, "external");
await signIn(page, context, "tenant");
```

Applications dropdown coverage discovers the currently exposed Category,
Claim Application Type and Status options at runtime. Every value is selected,
asserted and captured as an Allure screenshot attachment, so newly configured
values cannot silently escape coverage.

Authentication files contain sensitive session data. They are ignored by Git
and are intentionally excluded from shared ZIP packages.

## External user form authentication

Every spec under `tests/forms/external*myself` and `tests/forms/external*onbehalfother` uses one External login. The
login runs once. The saved session is then reused by Basic Needs, Historic
Claims, and Incentive Payment form tests. Those specs do not open the login
page again.

### Why

Each form used to sign in on its own. Five specs meant five logins, and a
slow or failed login failed the form even when the form itself was fine.
Signing in once keeps the run shorter and gives every form the same user.

### What the login writes

`tests/auth/external.auth.setup.ts` signs in at `EXTERNAL_USER_URL` with
`EXTERNAL_USERNAME` and `EXTERNAL_PASSWORD` from `environments/.env.local`.
`utils/LoginUtility.ts` decodes the Base64 password and submits the External
Portal login form. After the `Hello,` heading is visible, the setup saves the
session.

Playwright's storage file keeps cookies and local storage. This app also
keeps data in `sessionStorage`, and that file does not include it. One login
therefore writes two files, and every external form test loads both:

```text
.auth/external.json            cookies and local storage
.auth/external-session.json    session storage
```

Git ignores `.auth/`. The files hold a live session and must not be shared.
The same two files are also used by `npm run test:external`. A run that
includes both projects still logs in only once, because both depend on
`external-auth-setup`.

### How a form test starts

`playwright.config.ts` has a project named `external-user-forms`. It matches
only `tests/forms/external*myself.spec.ts` and `tests/forms/external*onbehalfother.spec.ts`, depends on `external-auth-setup`,
and sets `storageState` to `.auth/external.json`. Playwright runs the setup
project first, then starts each form test in a new browser context that
already has those cookies.

`fixtures/externalForm.fixture.ts` reads `.auth/external-session.json` and
puts that session storage back before the page opens. It then opens the
portal and waits until `Hello,` is visible. The spec receives that page as
`externalPage`.

The form page objects no longer call login. They start from the signed-in
dashboard, click `New Application`, and fill the form:

```text
tests/forms/externalBasicNeedsmyself.spec.ts
tests/forms/externalBasicNeedsonbehalfother.spec.ts
tests/forms/externalHistoricClaimsmyself.spec.ts
tests/forms/externalHistoricClaimsonbehalfother.spec.ts
tests/forms/externalIncentivePaymentmyself.spec.ts
tests/forms/externalIncentivePaymentonbehalfother.spec.ts
tests/forms/externalNationalRedressmyself.spec.ts
tests/forms/externalNationalRedressonbehalfother.spec.ts
```

The project runs one test at a time (`workers: 1`) so two forms cannot
submit over each other on the same user.

### How to run

From the project root, after `environments/.env.local` exists:

```powershell
npm run test:external-user-forms
```

That command runs the login setup, then the external myself and on-behalf form specs.
To run one spec and still log in only once:

```powershell
npx playwright test tests/forms/externalBasicNeedsmyself.spec.ts --project=external-user-forms
```

Run the login on its own when you only want to refresh the saved session:

```powershell
npx playwright test tests/auth/external.auth.setup.ts --project=external-auth-setup
```

If a form test lands on the login page, delete the `.auth` folder and run
`npm run test:external-user-forms` again. The setup creates a new session.

The default `chromium` project ignores `external*.spec.ts`, so
`npm test` does not run those forms a second time without the saved login.

## Screenshots

`utils/ScreenshotUtility.ts` takes a PNG of the current page and attaches it
to the Playwright test. Allure can show that attachment, and the Excel
reporter uses it as the row screenshot.

### Why

A failed assertion is easier to read next to the page the test actually saw.
The utility captures that page from the test, so the image stays with the
result instead of a loose file in the repo.

### How it runs

Tests that use `test` from `fixtures/base.fixture.ts` get this automatically.
After the scenario, and before the test is closed, the fixture calls
`ScreenshotUtility.captureEvidence`. It attaches one full-page PNG named
`evidence` to that test, for passed and failed tests. Skipped tests and a
closed page are left alone, and a capture problem never changes the test
result. There is no fixed wait: the screenshot is taken straight away. To
give a slow page more time, set `EVIDENCE_SCREENSHOT_HOLD_MS` (milliseconds)
in the environment, for example `$env:EVIDENCE_SCREENSHOT_HOLD_MS = 5000`.

Capture an extra shot at the step that must be proved:

```ts
await test.step("Complete applicant details", async () => {
  await applicationPage.fillApplicantDetails(data);
  await captureScreenshot("applicant-details-completed");
});
```

`captureScreenshot` is a fixture. It calls `ScreenshotUtility.capture`, saves
a full-page PNG, and attaches it under that name. If the full-page shot fails,
the utility retries with the visible viewport. Animations are turned off for
the shot.

## User story tests

`tests/CreateUserStory.js` creates a new test for one user story from its
portal, number, and title. One command writes the spec, the page object, and
the test data file. Common imports stay in `tests/all_import.spsc.ts`. The
generator does not add the story to that file.

### Why

Every user story needs the same pieces: a spec, a page with its locators, and
data. The shared file holds auth, actions, and the common pages. The story
spec imports that file and its own page. The page re-exports the story data,
so the spec does not import the data file itself.

### How to create one

From the project root. The portal is `admin`, `external`, or `tenant`:

```powershell
npm run create:userstory -- external US-142 "Submit Historic Abuse and Neglect form"
```

The number can be `US-142` or plain digits such as `1842`. Without arguments
the script asks for the portal, the number, the title, and how many test
cases to create. It writes:

```text
tests/userstory/external/US-142-submit-historic-abuse-and-neglect-form.spec.ts
pages/userstory/US142SubmitHistoricAbuseAndNeglectFormPage.ts
testData/userstory/US142SubmitHistoricAbuseAndNeglectFormData.ts
```

The script stops if any of those files already exists, so it never overwrites
your work. A class name cannot start with a digit, so story `1842` becomes
`US1842...Page`. The spec file keeps `1842-...spec.ts`.

### How many test cases

Add `--cases N` (or `--cases=N`, or `-n N`) to create exactly N test cases in
the one spec file:

```powershell
npm run create:userstory -- admin US-142 "Applications search" --cases 5
```

Without the option the script asks for the number when you run it in a
terminal, and creates 1 test case when it cannot ask. Every case is an empty
`test()` block with a unique title and ID, such as `TC_US142_01: Test Case 01`.
It uses the portal's existing signed-in page fixture (`adminPage`,
`externalPage` or `tenantPage`), so the body starts on the portal Home Page.
The generator adds no login, navigation, steps, clicks, form filling or
assertions. Write the steps of each case yourself, and rename the title if you
want a descriptive scenario name. Authentication runs once per portal through
the matching `tests/auth` setup project, and every case reuses the saved
session. Each executed case also gets its own end-of-test `evidence`
screenshot, which reaches Allure and its own Excel row.

### What each file is for

`tests/all_import.spsc.ts` is the shared import. It exports:

- `adminTest`, `externalTest`, and `tenantTest`, already signed in from the
  matching file under `tests/auth`
- `signIn(page, context, "admin" | "external" | "tenant")`, a one-line login
  that also saves `.auth/<portal>.json` and `.auth/<portal>-session.json`
- `openAdminFromAuth(browser, adminHomeUrl)`, which opens the Admin session
  saved by `tests/auth/admin.auth.setup.ts`
- the action classes in `pages/actions` and the common pages (Home, Login,
  Applications, Modules, External, Anonymous, and Tenant)
- `describeUserStory`, `expect`, and `attachTestData`

A user story spec has two imports. The first is the shared file. The second
is the story page, which also exports the story data:

```ts
import { attachTestData, describeUserStory, expect, externalTest as test } from "../../all_import.spsc";
import { createUS142SubmitHistoricAbuseAndNeglectFormData, US142SubmitHistoricAbuseAndNeglectFormPage } from "../../../pages/userstory/US142SubmitHistoricAbuseAndNeglectFormPage";
```

When the story should start from a saved login, use the portal test
(`externalTest`, `adminTest`, or `tenantTest`). Playwright runs the matching
file in `tests/auth` first. When the story must sign in itself, call one line:

```ts
await signIn(page, context, "external");
await signIn(page, context, "admin");
await signIn(page, context, "tenant");
```

After an External story submits a form, check it in ICM Applications with the
saved Admin session. Do not sign in again:

```ts
const admin = await openAdminFromAuth(
  browser,
  new URL(config.AdminHomePath, config.AdminBaseUrl).href,
);
const applications = new AdminApplicationsActions(admin.adminPage);
await applications.navigateToApplications();
await admin.close();
```

The generated page file is an empty class holding the `page`. Add the story
locators and actions to it as you write the steps.

The generated data file is an empty function. Add the values your test cases
need, for example from `TestDataGenerator`.

`describeUserStory` adds the `userStory` annotation. That annotation is how
the Excel reporter knows the story number.

### How to run

```powershell
# Every user story spec
npm run test:userstory

# One External story. Only External auth runs first, then this spec reuses it.
# If the story uses openAdminFromAuth, run --project=admin-auth-setup once first.
npx playwright test tests/userstory/external/US-142-submit-historic-abuse-and-neglect-form.spec.ts --project=userstory-external
```

The workbook for that story is
`outputs/manual-test-cases/userstory/external/US-142-submit-historic-abuse-and-neglect-form.xlsx`.
The `external` folder matches the portal folder of the spec.

## Excel workbooks

`reporters/excelScreenshotReporter.ts` is registered in `playwright.config.ts`
when `excelUpdate` is `true` there, or for one run with
`$env:EXCEL_UPDATE = "true"`. A run then writes the manual test-case workbook.
There is no separate command. The workbook always embeds the end-of-test
`evidence` screenshot.

### Why

The workbook is the shareable result of a run: one row per test, with the
scenario, the data, the steps, Pass or Fail, and the screenshot embedded in
the row. `tests/forms/anonyNationalRedress.spec.ts` produces
`outputs/manual-test-cases/forms/anonyNationalRedress.xlsx`.

### What a run creates

The path follows the spec file. `tests/` is dropped and `.spec` is dropped:

```text
tests/forms/anonyNationalRedress.spec.ts
  outputs/manual-test-cases/forms/anonyNationalRedress.xlsx
  outputs/manual-test-cases/forms/screenshots/anonyNationalRedress/TC_ANONYNATIONALREDRESS_001.png

tests/userstory/external/US-142-submit-historic-abuse-and-neglect-form.spec.ts
  outputs/manual-test-cases/userstory/external/US-142-submit-historic-abuse-and-neglect-form.xlsx

tests/LoginUser/adminUserLogin.spec.ts
  outputs/manual-test-cases/LoginUser/adminUserLogin.xlsx

tests/fullflow.spec.ts
  outputs/manual-test-cases/fullflow.xlsx

tests/Module/endtoendflow.spec.ts
  outputs/manual-test-cases/Module/endtoendflow.xlsx

outputs/Test_Run_Report.xlsx
```

`outputs/Test_Run_Report.xlsx` is the whole run on one sheet. Each spec
workbook keeps earlier rows and updates the scenarios that ran again. A title
such as `TC_AUTH_001: Verify successful Admin Portal login` keeps that id. A
title without an id gets the next id for that file, such as `TC_ABUSE_001`.

### How each column is filled

TC ID depends on whether the spec belongs to a user story. The reporter reads
the story number from the `userStory` annotation. If there is no annotation,
it reads the number from the start of a file name under `tests/userstory/`.
Each test in that file then gets a two-digit number after the story:

```text
User story US-142  ->  US-142-01, US-142-02, US-142-03
User story 1842    ->  1842-01, 1842-02
```

Other specs keep the `TC_<FILE>_001` format. An id is tied to its scenario,
so a test keeps the same id on later runs. A new test gets the next free
number.

Test Scenario is the title passed to `test()`, for every spec. The words
inside `test("...")` are copied into the column. This is only an example:

```ts
test("Submit Historic Abuse and Neglect form with dynamic data", async ({ page }, testInfo) => {
```

That example writes `Submit Historic Abuse and Neglect form with dynamic data`.
A different title writes that title instead. A leading `TC_...:` or
`US-142-01:` is removed.

Test Data comes from the data file. The spec passes the generated object to
`attachTestData(testInfo, data)`, which attaches it as JSON named `testData`.
The reporter writes one `key: value` line per field. A spec without that
attachment shows a short default sentence instead.

Test Steps come from the test itself. If the test uses `test.step`, each step
title is one numbered line. Otherwise the reporter reads the test body from
the spec file and writes one numbered line per statement, for example:

```text
1. await new anonyHistoricClaims(page).submit(buildHistoricClaimsAnswers(testInfo, scenario))
2. await expect(page.getByRole("button", { name: "Submit" })).toBeHidden()
```

`test.setTimeout(...)` and `attachTestData(...)` lines are left out because
they are not steps a tester performs.

Each row has these columns:

```text
TC ID, Test Scenario, Description, Preconditions, Test Data, Test Steps,
Expected Result, Actual Result, Pass/Fail, Screenshot
```

The Screenshot cell uses the `evidence` image from `ScreenshotUtility`. The
same PNG is copied beside that workbook, under
`outputs/manual-test-cases/<suite>/screenshots/`. Pass, Fail
and Skip come from the Playwright result. The first rows record the update
time and whether the latest run passed or failed.

If that `.xlsx` file is open, the reporter writes `<name>.latest.xlsx` beside
it instead of failing the run.

## Full Application-to-Case lifecycle

`tests/fullflow.spec.ts` is the serial end-to-end suite for the ICM journey
documented in `elvi-icm-userguide` (Application → Intake Review → Claim
Referral → Case → Review and Approval → Application Completed).

It uses `test.describe.serial` and six numbered cases:

```text
TC_FULL_001  External Basic Needs on behalf of someone else → reference
TC_FULL_002  Supervisor allocates the application to Case Worker
TC_FULL_003  Intake review, documents, client, claim referral → PSR...
TC_FULL_004  Accept claim, create Case, submit for Review → CASE-...
TC_FULL_005  Supervisor Review Report and send for Approval
TC_FULL_006  Approve Case; External Portal shows Completed
```

Shared ids are written to `.auth/fullflow-state.json` so a failed case can be
re-run alone with `--grep "TC_FULL_00X"` without repeating earlier steps.
Excel rows and evidence screenshots go to
`outputs/manual-test-cases/fullflow.xlsx` when `EXCEL_UPDATE=true`.

Each case uses `test.step` for numbered tester steps. Navigation allows up to
5 minutes for slow networks (`NAV_TIMEOUT`). External login is done inside the
spec; Case Worker uses `openAdminFromAuth` (Admin session from
`admin-auth-setup`); Supervisor uses Microsoft login.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
npx playwright test tests/fullflow.spec.ts --timeout=1800000

# Re-run only the last cases after a mid-suite failure
npx playwright test tests/fullflow.spec.ts --grep "TC_FULL_00[456]" --timeout=1800000
```

Close `fullflow.xlsx` before the run ends so the reporter can update that file
instead of writing `fullflow.latest.xlsx`. See `user guide.md` section 9 for
the full operator steps.

## Module end-to-end (`tests/Module/endtoendflow.spec.ts`)

`tests/Module/endtoendflow.spec.ts` is the original **single-test** Module
end-to-end path. It walks the same Application-to-Case journey as
`tests/fullflow.spec.ts`, but as one Playwright test titled:

```text
External Basic Needs through claim acceptance, case review, and approval
```

Flow summary:

1. Saved Admin/Case Worker session via `openAdminFromAuth`
2. External Basic Needs on behalf of someone else → submission reference
3. Supervisor Work Allocation → assign to Baskar M
4. Case Worker intake, documents, client, claim referral (`PSR...`)
5. Accept claim → Create Case → Submit for Review
6. Supervisor Review Report → Send for Approval
7. Approve Case → External Portal shows `Completed`

Differences from `tests/fullflow.spec.ts`:

- One test (no `TC_FULL_*` ids, no `.auth/fullflow-state.json` re-run)
- Excel workbook: `outputs/manual-test-cases/Module/endtoendflow.xlsx`
- Uses the `chromium` project (depends on `admin-auth-setup`)

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:LOCALAPPDATA\ms-playwright"
$env:EXCEL_UPDATE = "true"
npx playwright test tests/Module/endtoendflow.spec.ts --project=chromium --timeout=1800000

# Skip admin-auth-setup when .auth/admin.json is still valid
npx playwright test tests/Module/endtoendflow.spec.ts --project=chromium --no-deps --timeout=1800000
```

See `user guide.md` section 10 for the full operator steps. Prefer
`tests/fullflow.spec.ts` when you need numbered cases, per-stage Excel rows,
or re-running only a failed stage.

## Allure

Generate and open the Allure report:

```powershell
npm run allure:report
```

Or serve the current results directly:

```powershell
npm run allure:serve
```

## Project safety

Never commit or share these generated or sensitive paths:

```text
.auth/
environments/.env.*
node_modules/
allure-results/
allure-report/
playwright-report/
test-results/
screenshots/
```

`environments/.env.example` is intentionally retained as the safe setup
template.
