# Skill evals

Behavior evals for TDK skills, run with `claude plugin eval`. Contract tests check the wording of a skill; these cases check what an agent does with it. This directory is not shipped to consumers.

## Run

Every run calls a model on your own account. From `.specify/`:

```bash
mkdir -p ~/.cache/tdk-evals
TMPDIR=~/.cache/tdk-evals claude plugin eval . --eval-dir tests/evals --scaffold --trust-plugin \
  --allow-tools Write Edit Bash --ablation none --model claude-sonnet-5-6 --no-publish
```

- One case, one run: add `--case breakdown-mixed --runs 1`. One skill: add `--tag status`.
- `--ablation none`: the output format belongs to TDK, so a run without the plugin says nothing.
- Keep the model fixed when you compare two runs.
- On Linux, install `bubblewrap` and `socat` first; runs that use Bash are refused without them.
- `TMPDIR` under your home directory: with Claude Code 2.1.358 on Linux, sandboxed Bash could not write to a workspace under `/tmp` or `/var/tmp`.
- On Ubuntu, `apply-seccomp: ... Permission denied` in a transcript means AppArmor stops the sandbox. See [the sandbox troubleshooting page](https://code.claude.com/docs/en/sandbox-troubleshooting.md).

## Add a case

1. Create `<skill>-<situation>/` with `prompt.md`, `case.yaml`, `fixture.sh`, `workspace/` and `graders/`. Copy an existing case of the same kind.
2. List in `plugins` every plugin whose skills the case calls. The suite lives outside the plugins because a case inside one plugin cannot load another.
3. `fixture.sh` only copies files: `workspace/`, plus `_shared` when the skill reads `.specify/_shared`.
4. Prefer `regex` and `file_exists` graders on the produced file. Pair each "is absent" grader with an "is present" one, so an empty result cannot pass.
5. Use `sample` for every prefix and name. Run the case on the unchanged skill first: a new behavior must fail there.
