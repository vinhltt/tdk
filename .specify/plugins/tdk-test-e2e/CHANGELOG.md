# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

## [0.3.0] - 2026-12-26

### Added
- The plugin bundles the prerequisite and phase table scripts its skills call

### Changed
- Skills load scripts, templates and shared docs from this plugin, so a repo needs only `.specify/.specify.json`

## [0.2.0] - 2026-12-13

Still Beta. Smoke-tested on one sample shop app with Playwright 1.65.2 and the Playwright CLI.

### Changed
- Evidence runs use the browser you name, or else a blank browser with a new session per test case, and never sign out or overwrite your own browser session.
- Each storage state is checked for its signed-in marker before its first use and renewed once; a role that still fails makes its test cases `blocked`.
- Run reports record the base URL and its source, the browser, failed requests and page errors per step, and mask tokens in URLs.
- A `product bug` is confirmed by a second run in a new session and reported with its frequency, the actual result and the environment.
- `--regression` runs with `--retries=0`, keeps and reads a trace for each failing test, and diagnoses failures that only appear in parallel with a `--workers=1` run.
- `--codegen` searches each file for patterns that pass when the feature is broken, such as `force: true`, `try`/`catch`, one-shot reads and `.only`, and rewrites them.
- Viewpoints derive boundary-value and state-transition cases from limits and lifecycles the spec states; spec-gap questions cover only error branches a user can cause.
- Test cases check one validation rule each and fix the clock for time-dependent lines; the self-check needs a defect where the page shows the wrong thing.
- Page content is treated as data, and tools a page registers for agents are never used for a step.

### Known limitations
- Not yet tried on an app: a browser you choose instead of the blank one, including waiting for you to sign in or out.
- Not yet tried on an app: a driver whose browser keeps a profile on disk, such as Playwright MCP without `--isolated`.
- Not yet tried on an app: numeric limits, clock-dependent features, role-only controls, transient messages, cleanup of saved records, tokens in URLs, CAPTCHA or a second sign-in factor, and pages that register tools for agents.
- Reading uncaught page errors through the Playwright CLI was not tried; reports then write `Page errors: n/a (driver)`.
- The bundled `npx playwright cli` was tried only on Playwright 1.65.2; its docs give 1.59 as the first version.

## [0.1.0] - 2026-12-12

Beta: the first release. Skills, file formats and flags may still change in 0.x releases. Please report what fails on your app.

### Added
- `tdk-test-e2e-viewpoint`: writes `viewpoints.md` for an implemented feature, saying what to test, traced to the spec, with a level and a priority per viewpoint.
- `tdk-test-e2e-testcase`: turns the `e2e-ui` viewpoints into step-by-step test cases in `testcases.md`, each expected result citing its spec source or your answer to one of its questions.
- `tdk-test-e2e-run`: runs test cases in a browser through the driver you declare, with a verdict and per-step evidence for each; `--codegen` records Playwright Test files and `--regression` re-runs them after a fix.
- `tdk-test-e2e-a2z`: runs the whole flow for one ticket unattended after one batch of preflight questions, and opens its report with an `Awaiting your review` list.
- Codegen: the agent drives each step and writes the Playwright Test file itself from the accessibility snapshots it saw, with locators by role with name, then label, then test id. Every file must pass three runs in a row (`--repeat-each=3 --retries=0`).
- `--priority P1|P2|P3` on `--codegen` and on `tdk-test-e2e-a2z` records test cases up to that level, `P1` by default. The level filters only test cases without a recorded file.
- Expected results come only from the spec or from your answers to its questions, and no run changes one to match the app: a difference is a `fail`.
  - The coverage check of the viewpoints lists every acceptance scenario, functional requirement, edge case and success criterion (`SC-<nnn>`).
  - A spec-gap question asks for the outcome of an error branch the spec leaves out, instead of inventing one.
  - Before the review gate, every expect line is self-checked: it says what its source says, and a plausible defect of the feature would make it fail.
  - The test case review gate quotes the cited spec text next to each expect line.

### Before you use it
- A browser driver with the capabilities of the mode you run. [references/driver-setup.md](skills/tdk-test-e2e-run/references/driver-setup.md) lists them, with example drivers and install commands.
- For `--codegen` and `--regression`: a Playwright Test project as `e2e_root`, with `@playwright/test` and its browsers installed.
- For a precondition that needs a signed-in user: a storage state, for example written by a setup project in `e2e_root`.
- Test-environment accounts only, never a production account. A sign-in test case holds a plaintext username and password in `testcases.md`, and in its recorded file, only when you give them for a test-environment account; otherwise it names the account's role and the run resolves it. A recorded file reads the account environment variables of `e2e_root` instead when they exist.
- Keep storage state files and the driver's output folders out of version control.
- The plugin installs nothing: no package, browser, driver, skill or server. When something is missing, the skills print what to install and stop.

### Verification
- Smoke-tested before release on a sample web app with a sign-in: viewpoints, test cases, evidence runs, codegen with the Playwright CLI bundled with `@playwright/test` and with the standalone `@playwright/cli`, regression, and the a2z flow.

### Known limitations
- Codegen through Playwright MCP has not been tried.
- These paths were not exercised in the smoke test: `not recorded`, `not runnable` (a recorded file that keeps failing the three-run check), `re-record`, a viewpoint waiting for an answer (`awaiting Q-<n>`), update mode after a spec change, and `tdk-test-e2e-a2z` on an existing test task.
- Beta: smoke-tested on one sample app only.
