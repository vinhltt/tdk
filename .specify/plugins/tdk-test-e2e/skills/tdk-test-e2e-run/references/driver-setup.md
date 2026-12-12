# Driver setup

This is the only file of the plugin that names tools and install commands. The skills check capabilities, not tool
names, and point here when a capability is missing.

Rules:

- Everything here is an example, not an allowlist. A driver the user declares that has the same capabilities works too.
- The skills never run the install and setup commands in this file. They print the suggestion and stop; the user runs
  them.
- Every `npx` command below is written `npx --no`: it runs a package that is already installed and never fetches one.
  Without `--no`, `npx` fetches a missing package without asking when there is no terminal, and the `playwright-cli`
  name, outside a project that has `@playwright/cli`, resolves to an unrelated deprecated package. Install first, with
  the install commands of this file.
- A driver's own skill may say to update the spec or the test plan to match what the app does, or to heal a test until
  it passes. That advice does not apply to this plugin: expected results always come from the spec, and the driver is
  used only to act on the page and read it.
- To print a tool's version through `npx`, put `--` before the binary: `npx --no -- <bin> --version`. Without `--`,
  `npx` reads `--version` as its own option and prints the version of npm.
- These tools change fast. Check each command against the current docs of the version you install; the dates below say
  when each one was read or run.

## Capabilities by mode

| Mode | Capability needed | Examples |
|---|---|---|
| evidence (default) | A driver that drives a browser: opens a page, clicks, types, reads page text or an accessibility snapshot, and saves a screenshot when it can. No Playwright project and no version rule | Playwright CLI and its skill (default); Playwright MCP (alternative) |
| `--codegen` | The evidence capabilities with an accessibility snapshot that shows roles and names, plus reading an element's attribute by its snapshot reference (to read test ids) and opening a session of its own that loads a given storage state, and `@playwright/test` with its browsers installed in `e2e_root`. No Playwright version rule applies to the driver | Playwright CLI and its skill (default); Playwright MCP (alternative) |
| `--regression` | `@playwright/test` and its browsers installed in `e2e_root` | Playwright Test |

## Playwright CLI (default)

### Evidence only, no Playwright project

For a project that runs evidence mode and has no `e2e_root`. Not run in the spike.

```bash
npm install -g @playwright/cli@latest     # user-level install of the standalone CLI
playwright-cli install-browser chromium   # its browser; add --with-deps to install system dependencies too
```

Run the CLI from the run's evidence folder, `<TEST_DIR>/runs/<yyyyMMdd-HHmmss>/evidence/`, as working directory, so
the snapshots and logs it writes (`.playwright-cli/`) land there. There is no CLI config in that folder, so name the
browser when opening:

```bash
playwright-cli -s=<session> open --browser=chromium
playwright-cli -s=<session> state-load <storage state file>   # only when a precondition needs a signed-in user
playwright-cli -s=<session> goto <baseURL>/<route>
playwright-cli -s=<session> snapshot
playwright-cli -s=<session> eval "el => el.getAttribute('<test id attribute>')" <ref>   # the test id check of run Step 4
playwright-cli -s=<session> click <ref>
playwright-cli -s=<session> fill <ref> "<value>"
playwright-cli -s=<session> screenshot --filename=<TC-ID>-step-<n>.png
playwright-cli -s=<session> close
```

### Which CLI, in a Playwright project

- **`npx --no playwright cli`, shipped with `@playwright/test`.** Use it by default for `--codegen`: it always matches
  the runner. It opens a browser of its own, headless by default: see
  [The CLI opens its own browser](#the-cli-opens-its-own-browser).
- **The standalone `@playwright/cli` package (`npx --no playwright-cli`).** The test file is written from snapshots, and
  the driver never attaches to the test's browser, so a driver on another Playwright version than `e2e_root` is fine.
  On 2026-12-12, 0.1.25 (Playwright 1.66 alpha) recorded a sign-in test case for a 1.65.2 runner, and the file passed
  the stability check. To run it with `npx --no`, install it in `e2e_root` first; in the spike it was a dev dependency:

  ```bash
  npm install --save-dev @playwright/cli
  ```

### Skill (optional)

`install --skills` needs the standalone package: installed in `e2e_root` (above) for `npx --no playwright-cli`, or
installed at user level, then called as `playwright-cli install --skills`.

```bash
npx --no playwright-cli install --skills   # into .claude/skills/playwright-cli/; ran in the spike with @playwright/cli 0.1.25 installed in e2e_root
npx --no playwright init-skills            # the 1.65.2 equivalent, with --loop claude|agents; not run in the spike
```

The README also lists `--skills=agents` (installs into `.agents/skills`) and `--global` (installs into the home
directory); not run.

### Project setup, once per `e2e_root`

The user does these steps; the skills never write them. A short `playwright.config.ts` with a setup project that
writes the storage state. The account comes from the environment; no real value goes into a file.

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  use: {
    baseURL: process.env.BASE_URL ?? '<baseURL>',
    testIdAttribute: '<the test id attribute of the app>', // only when it is not data-testid
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: '.auth/auth.json' },
      dependencies: ['setup'],
    },
  ],
});
```

```ts
// tests/auth.setup.ts
import { test as setup, expect } from '@playwright/test';

setup('sign in as the test-environment user', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('<user name field>').fill(process.env.E2E_USER ?? '');
  await page.getByLabel('<password field>').fill(process.env.E2E_PASSWORD ?? '');
  await page.getByRole('button', { name: '<sign-in button>' }).click();
  await expect(page.getByRole('<role of an element only signed-in users see>')).toBeVisible();
  await page.context().storageState({ path: '.auth/auth.json' });
});
```

Keep these out of version control (`.gitignore` of `e2e_root`): the storage state and the files the CLI writes hold
credentials or page content.

```gitignore
.auth/
.playwright-cli/
test-results/
playwright-report/
```

### Codegen sequence

The sequence that ran on 2026-12-12, with placeholders: one fresh session per test case, opened by the CLI with the
project's CLI config. Run the CLI from a folder outside version control, such as the run's evidence folder, since its
output holds test credentials. `tests` is the `testDir`.

```bash
export PLAYWRIGHT_BROWSERS_PATH=<browsers path, only when not the default>
export E2E_USER=<test-user> E2E_PASSWORD=<test-password>

# each test case, from the evidence folder
npx --no --prefix <e2e_root> playwright cli -s=<session> open --config=<e2e_root>/.playwright/cli.config.json
npx --no --prefix <e2e_root> playwright cli -s=<session> state-load <e2e_root>/.auth/auth.json   # only for a signed-in precondition
npx --no --prefix <e2e_root> playwright cli -s=<session> goto <baseURL>/<route>
npx --no --prefix <e2e_root> playwright cli -s=<session> snapshot
npx --no --prefix <e2e_root> playwright cli -s=<session> eval "el => el.getAttribute('<test id attribute>')" <ref>
npx --no --prefix <e2e_root> playwright cli -s=<session> fill <ref> "$E2E_USER"   # an account goes in through its variable
npx --no --prefix <e2e_root> playwright cli -s=<session> click <ref>
npx --no --prefix <e2e_root> playwright cli -s=<session> snapshot                 # after every action
npx --no --prefix <e2e_root> playwright cli -s=<session> screenshot --filename=<TC-ID>-step-<n>.png
npx --no --prefix <e2e_root> playwright cli -s=<session> close

# in e2e_root: listing check, then stability check
export PLAYWRIGHT_HTML_OPEN=never
npx --no playwright test --list tests/<ticket>/<TC-ID>-<slug>.spec.ts
npx --no playwright test tests/<ticket>/<TC-ID>-<slug>.spec.ts --repeat-each=3 --retries=0
```

A storage state that may have expired is renewed first through the project's own setup, for example by running its
setup project in `e2e_root`; the spike did it through a script of the project. The run skill adds the "Runner settings"
of [`codegen-file-rules.md`](codegen-file-rules.md) to the runner commands: the chosen `--project=<name>`, and the
base URL variable (`BASE_URL` in the config above) when the run sets it.

Notes from the spikes:

- A snapshot shows roles, names, states and typed values, but no test id: read it with `eval` on the reference, with
  the attribute that `use.testIdAttribute` of the config names.
- Every command, `eval` included, also outputs a block of Playwright code. Ignore it: the test file is written from the
  snapshots.
- Pages can print credentials, and the CLI writes every action's snapshot to `.playwright-cli/`: keep that folder out
  of version control.
- Element references differ between sessions and change after every navigation: take a new snapshot after each one.
  Do not rely on their format.
- Snapshots of action pages go to `.playwright-cli/page-*.yml` and the app's console to `.playwright-cli/console-*.log`.
  The file a `goto` or another action writes holds the page as the command ended, before content that renders a moment
  later. In the 2026-12-08 smoke run, a message set right after the first render was missing from the `goto` file in
  four runs out of four, and present in the output of a `snapshot` command run next. Observe through an explicit
  `snapshot` after each action, not through the action's own file.
- The CLI also has a `secrets` setting (`PLAYWRIGHT_MCP_SECRETS_FILE`) that, per its README, replaces matching text in
  its responses with the secret's name. Not tried.

### Evidence mode in a Playwright project

Evidence mode needs no Playwright code, only a driver session on the app, and no version rule applies. Use the CLI
opening its own browser, as in the next section: every test case gets a fresh session, so one whose steps are the
sign-in starts signed out, and a precondition loads the storage state. `--codegen` uses the same sessions.

### The CLI opens its own browser

The session for evidence mode in a Playwright project and for `--codegen`. As a setup step, the user creates
`.playwright/cli.config.json` in `e2e_root`; the skills never write it:

```json
{ "browser": { "browserName": "chromium" }, "testIdAttribute": "<the test id attribute of the app>" }
```

`testIdAttribute` must match `use.testIdAttribute` of the Playwright config, which the skills read.

Run the CLI with the run's evidence folder, `<TEST_DIR>/runs/<yyyyMMdd-HHmmss>/evidence/`, as working directory, so the
snapshots and logs it writes (`.playwright-cli/`) land there. From that folder, `--prefix` resolves the package
installed in `e2e_root`, and `--config` loads the CLI config, which the CLI otherwise finds only in its working
directory.

With the CLI shipped with `@playwright/test`, the one for `--codegen`, use the commands of the
[codegen sequence](#codegen-sequence).

- On 2026-12-08, in a smoke run with `@playwright/test` 1.65.2, this form opened a headless browser of its own (its help
  lists `--headed` to show it). On 2026-12-12 the codegen sequence ran in it, for test cases signed in and signed out;
  a test case whose steps are the sign-in started signed out, and its file, which starts with
  `test.use({ storageState: { cookies: [], origins: [] } })`, passed `--repeat-each=3 --retries=0`.

With the standalone `@playwright/cli` package:

```bash
npx --no --prefix <e2e_root> playwright-cli -s=<session> open --config=<e2e_root>/.playwright/cli.config.json
npx --no --prefix <e2e_root> playwright-cli -s=<session> state-load <e2e_root>/.auth/auth.json   # only when a precondition needs a signed-in user
npx --no --prefix <e2e_root> playwright-cli -s=<session> goto <baseURL>/<route>
npx --no --prefix <e2e_root> playwright-cli -s=<session> snapshot
npx --no --prefix <e2e_root> playwright-cli -s=<session> click <ref>
npx --no --prefix <e2e_root> playwright-cli -s=<session> close
```

- On 2026-12-08 this form ran for whole evidence-mode test cases, signed out and signed in, with `@playwright/cli`
  0.1.25 installed in `e2e_root`; every output file landed in the evidence folder. Codegen with it ran on 2026-12-12 (above).
- Without `browserName`, `open` looks for the `chrome` channel and fails when it is not installed.

## Playwright MCP (alternative)

For projects that already use MCP. Not run in the spike.

- Add the server per harness:
  - Claude Code: `claude mcp add playwright npx @playwright/mcp@latest`
  - Codex: `codex mcp add playwright npx "@playwright/mcp@latest"`
  - Other clients: their standard MCP config with the command `npx @playwright/mcp@latest`. Each harness is configured
    separately.
- These server commands are the one exception to the `npx --no` rule: they are an install step the user chooses, and
  the harness fetches `@playwright/mcp` when it starts the server. The skills never run them.
- The README itself recommends the CLI with its skill for coding agents, because it avoids loading large tool schemas
  and accessibility trees into the context.
- Codegen would use its snapshot and evaluate tools, the latter on an element's reference to read test ids. Not tried.

## Playwright Test for `e2e_root`

```bash
npm init playwright@latest            # creates the Playwright Test project, as tdk-test-api-gen-code-playwright-ts also suggests
npx --no playwright install <browser> # installs a browser for the installed @playwright/test, for example chromium
```

## Sources

- README of `microsoft/playwright-cli`, with the `playwright-cli` skill and its references: read 2026-12-04, checked
  again 2026-12-08. The user-level install and `install-browser` come from it.
- README of `microsoft/playwright-mcp`: read 2026-12-08.
- Playwright Test documentation: installation, and authentication through a setup project and storage state. The
  config and setup shape above ran in the spike on 2026-12-08.
- npm documentation of `npm exec` (npm 12.2.3), for `--no` and for the `--yes` assumed without a terminal: read
  2026-12-08.
- Spike run on 2026-12-08 with `@playwright/test` 1.65.2, `@playwright/cli` 0.1.25 (Playwright 1.66 alpha) and Chromium,
  against a sample web app with a login: one test case recorded through the attached bundled CLI, and
  `--repeat-each=3 --retries=0` passed on the first try.
- Evidence run on 2026-12-08 against the same sample web app: whole test cases driven through the standalone CLI from
  the run's evidence folder, with `--prefix` and `--config`. There, `npx --no <bin> --version` printed the version of
  npm, and `npx --no -- <bin> --version` the version of the tool.
- Smoke run on 2026-12-08 against the same sample web app, with `@playwright/test` 1.65.2: the bundled CLI opened a
  browser of its own from the run's evidence folder, with `--prefix` and `--config`, and recorded a test case whose
  steps are the sign-in, starting signed out; its file passed `--repeat-each=3 --retries=0`.
- Spike run on 2026-12-12 with `@playwright/test` 1.65.2 and its bundled CLI, against a sample web app with a login:
  four test cases written from snapshots, signed in and signed out, each in a session the CLI opened itself, with test
  ids read through `eval`; every file passed `--repeat-each=3 --retries=0`, one after a locator fix.
