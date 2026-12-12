# Changelog

All notable changes to this plugin will be documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), Semver.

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
