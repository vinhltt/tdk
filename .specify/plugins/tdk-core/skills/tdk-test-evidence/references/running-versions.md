# Running the versions

How to find, build and start the version before and the version after a change. Load it in Step 4 of the skill, before
the question to the user: it decides what that question must contain.

## Which commit is which

Work per repository the change touches. A repository the change does not touch is shared by both versions.

| Version | Where | Commit |
|---|---|---|
| after | The checkout that holds the change: the `Worktree path` of the repository in `<FEATURE_DIR>/git-map.md` when it has one, else the repository itself | `HEAD`, plus the list of uncommitted and untracked files when there are any |
| before | A temporary worktree this run creates | The base commit: where the branch left its base |

Check first that the checkout holds this ticket's change: compare `git -C <checkout> rev-parse --abbrev-ref HEAD` with the
repository's `Branch` in `git-map.md`, or with `feature_branch` of the spec when there is no such row. When they differ, or a
recorded worktree is gone, ask which checkout or commit to test. A checkout on another task's branch would put that task's
result in this report.

Find the base commit from two sources:

- **Recorded:** `base_commit_by_repo` in `git-map.md`. A value that is not a full object name, or that does not exist in the
  repository, is an error: STOP and ask. Ask too when it is not an ancestor of the tested commit.
- **Computed:** `git -C <checkout> merge-base HEAD <base branch>`. Take the base branch from the
  `Base ref` in `git-map.md`, the `milestone_branch` of the spec, or the user. Ask when none names one, unless there is a
  recorded commit: then use that one.

Use the recorded one when there is one and both agree, else the computed one. When they differ, list
`git -C <checkout> log --oneline <recorded>..<computed>`, propose one, and let the user decide in Step 4: commits of other
work mean that the branch was rebased or has merged its base in, so propose the computed one; commits of this ticket mean
that the branch is already merged, so propose the recorded one. An empty list means that the computed commit is the older
one: propose the recorded one. Always show the chosen commit with its subject line.

Then compare the application with the base commit, counting committed, uncommitted and untracked files and leaving out those
under `FEATURE_DIR`:

- **It differs:** the base commit is the old version and the checkout is the new one, also when the change is not committed yet.
- **It does not differ:** ask whether the change is already on the base branch. When it is, a `feature` runs the checkout as
  `after`; for the other types, ask for the commit just before the change and use that as `before`. Only when the user confirms that a bug has no fix yet, use that row of Step 2: run the current
  checkout as `before` and create no worktree. For any other type with no change to test, STOP and say so.

When the user gives two URLs, use them and build nothing. Ask which commit each one runs, and write `commit: not
confirmed` when nobody can tell.

## The worktree for the old version

After the user agreed in Step 4:

```bash
git -C "<repo>" worktree add --detach "<worktree path>" "<base commit>"
```

- The path is `<project root>/_worktrees/evidence/<repo name>-<short commit>` when
  `git -C "<project root>" check-ignore -q _worktrees/` succeeds. Otherwise use a new folder in the system's temporary
  directory. Never edit `.gitignore` for this. When the path exists, or `git -C "<repo>" worktree list` still
  names it, add a suffix such as `-2`. Never reuse or remove a worktree another run left behind; name it in the final message.
- `tdk-repo-worktree` does not fit here: it opens a task branch and records it in `git-map.md`. This worktree is
  detached, is never recorded there, and no work is done in it.
- Never check out the old commit in the user's own checkout, and never stash or reset anything there.
- A new worktree has tracked files only. List in Step 4 the ignored files the app needs (`.env`, local settings,
  certificates). After creating the worktree, print the commands that copy them there, and wait until the user says that they
  ran them; never copy or open a secret yourself. This pause is planned: it is no reason to skip before.
- Install dependencies there with the project's own lockfile command, once the user has agreed to it.
- When the repository has submodules, run `git -C "<worktree path>" submodule update --init`. This also writes the submodule
  URLs to the repository's shared git config, so list it in Step 4.

Remove it only after a yes, with its servers stopped: `git -C "<repo>" worktree remove "<worktree path>"`. When git refuses
because of changed files, name them in the question, and add `--force` only when the user agrees to lose them. Git also
refuses a worktree with submodules even when it is clean: check that the worktree and its submodules have no changes, say
that `--force` is needed for this reason, and use it after a yes.

## Starting both versions

- Take the build and start commands from the project's own docs, scripts and settings, and show them in Step 4. Never
  invent one.
- Run both versions side by side on different ports. Set the port through an environment variable or an argument. When
  only a config file can set it, change it in the temporary worktree, never in the user's checkout; when that is not
  possible, ask, keep a copy, and restore it in Step 7.
- Before starting, check that each port is free. A port held by a process this run did not start belongs to someone else:
  pick another port, never stop that process. When the user already runs the new version, use it, after checking which
  commit it runs.
- Start servers so that they can be stopped again: note the command, process ID, port and version of each one.
- A front end and an API that changed together need a pair per version. Check that each front end calls its own API.
- Wait until the app answers before the first scenario. A page that does not load is a setup problem, not a result.

## Data

- Point both versions at the same database, so that the data is identical. Use a local or test database, never production.
- List the changed files with `git -C <checkout> diff --name-only <base commit>` and the new ones with
  `git -C <checkout> ls-files --others --exclude-standard`. When either shows a database migration or schema change, or the
  app migrates at start, one shared database can break the old version or lose data. Propose a separate database for each
  version, loaded with the same data, and let the user choose.
- When a scenario writes data, give each attempt its own fresh record with the same values. Restore the starting state only
  with the command the user agreed to in Step 4, and never drop, truncate or reseed a whole database. Say in the report
  which one was done.
- Remove records a scenario created only when the user agreed to it in Step 4.
