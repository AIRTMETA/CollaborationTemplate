---
description: "Submit multiple changes for a task and verify each engineering review and project registration."
kind: "guide"
---

# UE delivery

[English](ue.md) | [中文](ue-zh.md)

UE programmers and scene artists share one private engineering repository. Each role has a separate task in the project repository, even when one person fills both roles. A task can have multiple deliveries. Each delivery produces one engineering review and one registration. Only the first project pull request counts toward response time.

## Check out the project version

Run these commands at the root of the project repository with a clean working tree. You need Git LFS, GitHub CLI and access to the engineering repository and any private nested dependencies. For task 34, start a new local branch from the recorded revision.

```powershell
gh auth status
git lfs install --local
git submodule update --init --recursive -- app/ue/project
git -C app/ue/project lfs pull
git -C app/ue/project switch -c work/task-34
```

The submodule points to the project’s own engineering repository. A new member uses this version even if the upstream template has advanced. Commit the engineering changes inside the submodule. Leave the submodule working tree clean.

## Submit one task

From the project root, run the [submission tool](../.github/scripts/ue-submit.mjs) with the **project task number**, not the engineering pull request number. Use the GitHub login assigned to that role in [the roster](../settings/team.yml).

```powershell
node .github/scripts/ue-submit.mjs 34
```

The first delivery uses `ue/task-34` in both repositories. The command prints both URLs. Retry on the same local engineering branch after an interruption. Add commits on that branch during review to update the same pair. Never force-push.

After merge, sync engineering `main`, create a local work branch, commit the change and run the same command with the original task number. Use separate local branches for parallel reviews too. Each additional pair uses `ue/task-34-<id>` where `<id>` is the first 12 characters of its initial engineering commit. This identifies a pair independently of merge order.

## Follow the two pull requests

1. **Engineering review.** A reviewer other than the author approves the current revision and merges it into engineering `main`. Resolve conflicting source or scene changes in that repository.
2. **Project registration.** The workbench verifies the task, approval and engineering checks. It writes the first entry to `app/ue/deliveries/34.yml` and subsequent entries to `app/ue/deliveries/34-<id>.yml`. It updates the revision and the submodule pointer, waits for the new `scope` check and automatically merges the registration. Never merge a candidate manually.
3. **Parallel submissions.** If another task advances the pointer, the workbench rebuilds the registration on the latest project branch tip. It keeps the newer revision containing both changes and checks the new commit again. Project acceptance remains separate.

## If registration stops

Check both pull requests, the current approved commit and the latest checks. A pointer conflict can prevent GitHub from starting checks. The workbench can rebuild that registration before checking the new commit. A failed check, a closed task, invalid permissions or divergent engineering history needs attention. Correct the cause and let the workbench retry. Do not edit the registration by hand.
