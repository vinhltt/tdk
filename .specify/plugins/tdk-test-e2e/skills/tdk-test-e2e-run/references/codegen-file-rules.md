# Codegen file rules

How `/tdk-test-e2e-run --codegen` turns one test case into one Playwright Test file, the runner settings both
`--codegen` and `--regression` use, and the rules `--regression` follows when it repairs a file. Files written here are
the consumer's test code in `e2e_root`; they are never part of TDK.
Commands for the example drivers are in the setup doc, [`driver-setup.md`](driver-setup.md).

## Runner settings

Step 3 of the run skill resolves these for `--codegen` and `--regression`. Every runner command of the run uses them:
the listing check, the stability check and the regression run.

**Project.** Always write the flag as `--project=<name>`. The flag accepts several values, so when a space separates
the flag from its value, the runner reads a file path that follows as one more project name. With one project in the
config, pass no `--project`. With several, never pick a setup-only project: one
whose `testMatch` matches only setup files, or one that another project names in its `dependencies` or `teardown`.
Pick the project that runs the UI tests: the one the user named; else the only one that is not setup-only; else ask
once, and with `--auto` STOP and list the candidates. Record it in the report.

**Listing check.** Before the stability check and before the regression run, confirm in `e2e_root` that the runner
lists each file: `npx --no playwright test --list --project=<name> <file>`, without `--project` for a one-project
config. A file that is not listed, like a "No tests found", is a configuration problem: report the project, the file
and the listing, and STOP the mode. It never means that the ticket has no `.spec.ts` file, and never makes a file
`not runnable`.

**Base URL.** The base URL is the one the runner resolves: `use.baseURL` of the config in `e2e_root`, with the
environment variable it reads when that variable is set. The driver, and the evidence run of a failing regression
test, use it too. A different URL the user gave in this session counts only when the config reads its base URL from
an environment variable: set that variable to it on every runner command, and record it in the report. Otherwise,
without `--auto`, say that the runner will use the config's URL and ask once: use it, which replaces the user's URL
for the rest of the session, or stop. With `--auto`, STOP. When the config resolves no base URL, ask once for the
value of the variable it reads; when it reads none, or with `--auto`, STOP.

## Recording

- Give each test case a fresh session that the driver opens itself, at the runner's base URL, and close it when the
  test case ends. A signed-in precondition loads the storage state, as "Sign-in" says.
- Drive each step as evidence mode does (Step 4 of the run skill): act through the driver, take a snapshot after every
  action, apart from the action's own output, and compare the expect lines. Then write the step's code yourself, with
  locators from the snapshots of this session.
- Drivers may also output Playwright code for each command: ignore all of it. The file is written from the snapshots.

## Sign-in

- **Sign-in as a precondition** (the test case does not test signing in): the browser is signed in through the storage
  state, written by the setup project or given as a file, renewed first through the project's own setup when it may
  have expired. No account is typed through the driver, so the file carries no credential.
- **Sign-in as the behaviour under test** (a successful sign-in, a locked account, a wrong password): drive those steps
  through the driver and record them like any other step. The account typed is the test-environment account resolved
  for the test case's role (the Sign-in row of Step 3 of the run skill). When the project loads a storage state, the
  recording and the file start signed out: record these steps in a session that loads no storage state, and start the
  file with `test.use({ storageState: { cookies: [], origins: [] } })`.
- The driver and its snapshots may be used on the sign-in page whenever a test case needs it. What the report and the
  evidence may show is limited by the masking rule of [`run-report-template.md`](run-report-template.md).

## Locators from the snapshot

Take every locator from the roles, names, labels and test ids that the snapshots of this session show.

**Locator order**, for every action and assertion: a role with its name, then a label, then a test id; text only for
static copy the test case names; never a CSS or XPath chain. A control with none of the three gets a scoped role
(below), else one stable `id` or `name` attribute, read through the driver like a test id, that is not generated and
holds no data value, as one attribute selector (`#<id>` or `[name="<name>"]`). Either is an unstable-locator finding
(run Step 4). Without either, the test case is `not recorded`, with that reason, also when the control is an
assertion target: a missing locator is never a `// manual assert:`.

- **Test id.** A snapshot shows none. Read, through the driver, the attribute that `use.testIdAttribute` of the config
  names (`data-testid` by default; in evidence mode, the one run Step 4 names) on the element's snapshot reference.
  Never take a test id from the app's source or from code the driver outputs. Do not rely on the format of references.
- **Scoped role.** An element with a role other than `generic`, `none` or `presentation`, but no name, is located
  through the nearest element around it that has a role with a name, when it is the only element of its role there,
  for example `page.getByRole('form', { name: 'Checkout' }).getByRole('alert')`. That is a usable locator, never a
  reason for `not recorded`.
- **Unique name.** A name must be unique on the page before and after a navigation: the `expect` right after a click
  that navigates is first evaluated on the old page, and a strict-mode error fails at once. Check uniqueness in the
  snapshots before and after the action; scope to an element that exists only on the target page.
- **Position.** For a step that picks by position ("the first product", "any item"), scope to the item by position,
  read the run-time value (for example its name) before the click, then act on the control inside the item. Never
  `.first()` on a page-level control whose name changes after the action. Assert a run-time value through a
  role-with-name locator with `exact: true`.
- **Name with state** (for example a count): match only its fixed part (an anchored regex) or use the test id.
- **Values.** A value typed into a field the Data marks `<unique>` is generated at run time, never the one typed in the
  session. A value a later `expect` needs that the expected result does not name (for example the name of the product
  just added) is read from the page at run time, into a variable.

The report lists, per recorded test case, every locator that is not a role with a name, a label or a test id (a
scoped role, a fallback `#<id>` or `[name]`, text for static copy, position scoping), with the snapshot line it came
from and why.

## File

Path: `<testDir>/<ticket>/TC-NNN-<slug>.spec.ts`, where `<slug>` is the test case name in kebab case, at most about
six words.

`<testDir>` is the `testDir` of the project chosen in "Runner settings", or of the only one; else the top-level
`testDir` of `playwright.config.*`; else the config's directory. A relative `testDir` is relative to the config's
directory. Where no project is chosen, as when the testcase skill checks whether a file exists, the `testDir` of any
project counts.

```ts
// tc: sample-001/TC-001
// review: pending
import { test, expect } from '@playwright/test';

test('TC-001: Signed-in user confirms the order and sees the summary', { tag: ['@sample-001', '@TC-001'] }, async ({ page }, testInfo) => {
  const unique = `${Date.now()}-${testInfo.workerIndex}-${testInfo.repeatEachIndex}`;
  const orderNote = `note-${unique}`;

  // Precondition: the cart holds one item.
  await page.goto('/products');
  const firstProduct = page.getByTestId('product-card').first();
  const addedName = (await firstProduct.getByTestId('product-name').innerText()).trim();
  await firstProduct.getByRole('button', { name: 'Add to cart' }).click();

  // Step 1: Open the cart page.
  await page.goto('/cart');
  // expect: The cart lists the item added in the precondition (UR-1/AS-1)
  await expect(page.getByRole('list', { name: 'Cart items' }).getByRole('link', { name: addedName, exact: true })).toBeVisible();

  // Step 2: Click "Checkout".
  await page.getByRole('button', { name: 'Checkout' }).click();
  // expect: The checkout form is shown (FR-001)
  await expect(page.getByRole('form', { name: 'Checkout' })).toBeVisible();

  // Step 3: Enter the order note from Data and click "Confirm order".
  await page.getByLabel('Order note').fill(orderNote);
  await page.getByRole('button', { name: 'Confirm order' }).click();
  // expect: The order summary shows the entered order note (UR-1/AS-1)
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText(orderNote);
  // expect: A confirmation email is sent to the buyer (FR-008)
  // manual assert: A confirmation email is sent to the buyer (FR-008)
});
```

- The header `// tc: <ticket>/<TC-ID>` links the file to its test case by ID, never by path: `e2e_root` may be another
  repository.
- `// review: pending` is present while the test case is `pending`. Any codegen or regression run removes it from
  every file of the ticket whose test case is now `approved`, recorded again or not.
- The title starts with `<TC-ID>: `. The tags are `@<ticket>` and `@<TC-ID>`.
- Each step gets a `// Step <n>: <step text>` comment, followed by its code, in step order. A `goto` takes a path
  relative to `baseURL`, never an absolute URL.
- A precondition other than the sign-in, for example an empty cart, is built by the file itself at the start of the
  test, through the UI or an API call.
- Each `- expect:` line gets a `// expect: <line>` comment right after its step, followed by at least one `expect`
  assertion, or by a `// manual assert: <Expected>` comment when no assertion can express it. A test case with a
  manual assert is `partial`.

## Assertions

- Take the target element's locator from the snapshots, as "Locators from the snapshot" says. When it would rely on
  text that is not static copy the test case names, on position (`nth`), or on data values (a record id or a price in
  it), use the nearest element that has a role with a name, a label or a test id instead. An expect line about a whole
  page or list asserts on its container (a role with a name, or a test id read through the driver), not on its first
  item.
- Write each assertion from the words of the expect line. Use a literal only when the expect line names the value;
  otherwise assert the outcome it names (visible, enabled, contains a Data value or a value read at run time), and
  never copy a value seen on the screen.
- Choose in this order, and take the first that can express the expect line:
  1. A web-first assertion on the UI: `toBeVisible`, `toHaveText`, `toContainText`, `toHaveValue`, `toBeChecked`,
     `toBeEnabled`, and the like.
  2. `toHaveURL`.
  3. A check on a network response or an API call the test makes.
  4. `// manual assert: <Expected>`.

## Waiting and data

- Never use `waitForTimeout`, `networkidle`, `waitForLoadState` or `waitForNavigation`. Wait only through
  auto-waiting locators, `locator.waitFor()` and web-first assertions.
- Every value the Data line marks `<unique>` is generated at run time, unique across workers and repeats, for example
  from `Date.now()` with the worker and repeat index.
- No assertion on a global count, such as the total number of records. Assert on the records the test created.

## Credentials

- For a precondition, the file signs in through the storage state the project config loads, usually written by a
  setup project, or through `test.use({ storageState: '<path>' })` with a path the user gave.
- A test case whose steps are the sign-in types the test-environment account resolved for its role. In the file, a
  plaintext password of a test-environment account is accepted. When `e2e_root` has environment variables that hold
  the account of that role (for example the ones its setup test reads), prefer those variables: read each at the top
  of the test and throw an error that names it when it is unset or empty; never skip the test.
- Never a production credential.
- The storage state file and the driver's output folders (snapshots, console logs) hold credentials or page content.
  Remind the user to keep them out of version control. Never edit the consumer's `.gitignore`.

## Finish and stability check

1. Confirm through the driver that no session this run opened is left open.
2. Search the file for `waitForTimeout`, `networkidle`, `waitForLoadState` and `waitForNavigation`. Remove any hit
   and let the next auto-waiting locator or web-first assertion do the waiting, before going on.
3. Run the listing check above. When the file is not listed, delete it as for `not runnable` below, keep its content
   in the report with the configuration problem as the cause, and STOP the mode; the test case is `not recorded`.
4. Run, with the working directory set to `e2e_root`, headless, with the runner settings above:

   ```bash
   npx --no playwright test <file> --repeat-each=3 --retries=0
   ```

All three runs must pass. When one fails, the only allowed fixes are to the locator, to the way the test waits (within
the rules above), or to the test data (fresh unique values, cleanup, a created precondition). List each fix in the
report, then run the check again. When it still fails, the file is `not runnable`: delete it from `e2e_root`, so it
breaks neither the consumer's suite nor a later `--regression`, and keep its last content in the report under the test
case (masked like any report content). When the attempt replaced an earlier committed file, say so in the report and
print `git -C <e2e_root> restore <file>` for the user to run. Expected outcomes, and the matcher and expected value of
an assertion, never change to make the check pass (a change to its locator is a locator fix like any other), and
`test.skip()`, `test.fixme()` or `test.fail()` is never added.

## Existing file

A test case whose file exists is recorded again only when it carries the `re-record` flag, or when the user names it
with `--tc`. Recording again replaces the file. After an accepted recording (`automated` or `partial`), delete every
other file of the test case (a `<TC-ID>-*.spec.ts` under another slug, or a file whose `// tc:` header names it), and
remove `re-record` from the test case's Flags.
