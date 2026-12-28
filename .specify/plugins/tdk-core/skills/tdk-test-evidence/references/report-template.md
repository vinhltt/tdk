# Report template

One run writes one `report.md` in this shape. Keep the section order and the English headings; write the prose in the
language of the spec. Every section is required.

A `feature` report has no Before column or row anywhere: not in the frontmatter, the tables or the results.

## Example: bug fix

````markdown
---
source_spec: feature/sample-001
type: bug-fix                   # bug-fix | change | feature
generated_at: 2026-12-08T16:05:07+07:00
before: a1b2c3d                 # short commit; "not run: <reason>"; leave the key out for a feature
after: d4e5f6a                  # short commit; add "+ uncommitted changes" when there are any; "not run: <reason>"
conclusion: fixed               # one word from the conclusion table under "Result words"
---

# Test evidence: feature/sample-001

## Conclusion

The order list ignored the "Paid" filter on the old version. The new version shows paid orders only, in the same
scenario with the same data.

## PR summary

> **Tested:** the order filter, before (a1b2c3d) and after (d4e5f6a), locally on 2026-12-08 as a buyer.
>
> | Scenario | Before | After |
> |---|---|---|
> | Filter orders by "Paid" | 12 orders, 5 of them unpaid | 7 orders, all paid |
> | No filter | 12 orders | 12 orders |
>
> **Attach:** before-S1-step-3.png, after-S1-step-3.png, after-S1.webm; the rest of `evidence/` on request
>
> **Not tested:** the deployed test environment

## Comparison

| Scenario | Expected | Before (a1b2c3d) | After (d4e5f6a) | Evidence |
|---|---|---|---|---|
| S1 Filter orders by "Paid" | Old: unpaid orders are listed. New: paid orders only (UR-1/AS-2) | reproduced: 12 orders, 5 unpaid | pass: 7 orders, all paid | before-S1-step-3.png, after-S1-step-3.png |
| S2 No filter (valid case) | All 12 orders (UR-1/AS-1) | pass | pass | before-S2-step-1.png, after-S2-step-1.png |
| S3 Filter without a match (edge case) | The message "No orders" (Edge-1) | not run: edge case, new version only | pass | after-S3-step-2.png |

## Environment and data

| | Before | After |
|---|---|---|
| Commit | a1b2c3d "Add order export" | d4e5f6a "Fix the order filter", no uncommitted changes |
| URL | http://localhost:5101 | http://localhost:5102 |
| Environment | local | local |
| Tested at | 2026-12-08 15:48 | 2026-12-08 15:56 |
| Account role | buyer (test account) | buyer (test account) |
| Driver | the browser driver the user named | same |

Data: one test database for both versions; 12 orders of the test buyer, 7 paid and 5 unpaid. No scenario writes data.

## Steps to repeat

1. Old version: `git worktree add --detach <path> a1b2c3d`, then `<start command>` with `PORT=5101`.
2. New version: at d4e5f6a, `<start command>` with `PORT=5102`.
3. S1: sign in as the test buyer, open `/orders`, choose "Paid" in the status filter.
   Same through the API: `curl -H "Authorization: Bearer <token>" "http://localhost:5102/api/orders?status=paid"`
4. S2: ...

## Results

### S1 Filter orders by "Paid"

**Before: reproduced**

```text
Orders (12)  #1001 Paid  #1002 Unpaid  ...
```

![S1 before the fix](evidence/before-S1-step-3.png)

**After: pass**

```text
Orders (7)  #1001 Paid  #1004 Paid  ...
```

![S1 after the fix](evidence/after-S1-step-3.png)

Video: [after-S1.webm](evidence/after-S1.webm)
Checked against the database: 7 orders of this buyer have the status `paid`.

### S2 ...

## Not tested

- Deployed test environment: the change is not deployed there.
- S3 on the old version: the edge case concerns the new filter only.

## Next steps

- Review this report, attach the listed files to the pull request, and commit `report.md`.
````

## Result words

| Word | When |
|---|---|
| `reproduced` / `not reproduced` | Only in Before of a bug: the wrong result the scenario predicts was seen, or was not seen. Add the counts when it did not appear every time: `reproduced (1 of 2)` |
| `old behaviour` | Only in Before of a `change`: what the old version does, stated in the cell |
| `pass` | The whole expected result was seen |
| `fail` | Something else was seen; the cell says what, and how often |
| `not observable` | The scenario ran, but the result cannot be seen from here; the cell says why |
| `not run: <reason>` | It did not run |

| `conclusion` | When |
|---|---|
| `fixed` | Bug fix: main scenario `reproduced` before in every attempt and `pass` after, and no scenario failed after. Never for an intermittent bug, as Step 5 defines it |
| `reproduced` | Bug without a fix yet, seen on the current version |
| `not reproduced` | The bug did not appear on the old version; After is `not run` |
| `changed` | Change: `old behaviour` before, `pass` after, and no scenario failed after |
| `no difference` | Change: the old version already did what the new one does |
| `works` | New feature, before skipped, or an intermittent bug that was reproduced before: every main scenario passed and none failed. For such a bug the prose gives both counts and says that the passes do not prove the fix |
| `failed` | At least one scenario failed after, or on the deployed environment |
| `incomplete` | None of the above holds, for example a main scenario is `not observable` or `not run` |

When several rows fit, `failed` wins. The prose never claims more than this word: without a before run, it never says "as
before", "still" or "unchanged".

## Section rules

- **PR summary** is a finished block: the user, or a skill that writes a pull request description, copies it as it is,
  without running anything again. It names files, not local paths, and says what was not tested.
- **Environment and data** gives every result its environment, commit, date and account role. When a scenario differs, for
  example another role, say so under that scenario.
- **Steps to repeat** lets another person repeat the test from the report alone: how to get each version running, the data,
  and every step or request.
- **Several repositories**: write each commit as `<repo>@<commit>`, separated by commas, in the frontmatter and the tables.
- **A deployed run** adds a `Deployed` column to "Comparison" and "Environment and data", its files start with `deployed-`,
  and "PR summary" gives its result.
- **Not tested** is never left out and never empty. Name at least the environments that were not used, each with a reason.
- Quote what was seen verbatim, and only the part the expected result needs.

## Masking

- Replace a secret or personal value with a placeholder such as `<token>`, `<test-password>` or `<email>`, in the prose, the
  commands, the quoted responses and the URLs. This covers passwords, tokens, cookies, connection strings, `user:password@`
  in a URL, token parameters in a query string, and real names, emails, phone numbers and addresses.
- Refer to an account by its role, never by its login.
- An image cannot be masked afterwards. Before the screenshot, pick test data, or capture only the element that shows the
  result. When sensitive data is still visible, delete the file and write `screenshot: n/a (sensitive data on page)`.
- The same holds for a video: record only screens that show test data, and delete it when in doubt.
- Read the finished report once more for these values before showing it.
