---
description: "Use one task to select one role and verify the allowed paths before opening a pull request."
kind: "standard"
---

# Task and delivery rules

[English](delivery.md) | [中文](delivery-zh.md)

## Assign one role per task

Start a new Feishu group topic. The assistant uses [the roster](../settings/team.yml) to propose participating roles, outputs, acceptance criteria and direct dependencies. Roles can comment. Each revision replaces the old code. The manager replies in the same thread with `确认计划 草案编号`, replacing the placeholder with the latest draft code. The workbench creates a `plan` and one `task` for each participating role. Tasks without prerequisites start immediately.

This frontend task needs design and backend. Use actual logins, role keys and task numbers. Write `依赖任务：无` for independent work.

```text
归属计划：#12
**角色**：前端 · example-user
岗位标识：frontend
依赖任务：#14、#15
```

Keep both issues open during delivery. One person can handle frontend and backend by taking two tasks on separate branches. Each task permits only its own role’s changes.

## Choose the delivery path

| Role | Path in the project repository | Submission |
| --- | --- | --- |
| Product | `design/product/` | Requirements and acceptance criteria |
| Design | `design/ui/` | Interface and visual specifications |
| Frontend | `app/web/` | Client code |
| Backend | `app/api/` | Service code |
| UE programming or scene art | `app/ue/` | Use the [UE submission command](ue.md) to register engineering work |

[Scope rules](../settings/scopes.yml) determine permitted paths. The UE registration area is reserved. Keep engineering source and assets in the private repository.

## Open a result pull request

For an ordinary task, target `main` in the project repository. For plan 12 and task 34, the first two lines of the pull request body must be exactly as shown. Substitute the actual numbers. Put review notes below them and do not repeat either reference.

```text
归属计划 #12
关联任务 #34
```

Every pull request into a new project’s protected `main` must pass `documentation` and `scope`. This includes code-only changes. A successful documentation check does not grant permission to change files outside the task.

If `scope` fails, check the two references, the assigned account, role key and every changed path. Move unrelated changes to their own task. Push corrections to the original branch. A passing check confirms submission eligibility. The reviewer still assesses the deliverable against the plan.

## Handoff and completion

Create one plan per requirement. Each task belongs to one plan and can have multiple project pull requests. Each pull request belongs to one task. Avoid issue-closing keywords. Early PRs are allowed. Roster position has no effect on handoffs.

1. The workbench requests review by downstream roles and the manager in the original Feishu topic. After notification, successful checks and resolution of objections, anyone with merge access may merge an ordinary pull request without waiting for replies.
2. Each upstream task needs one valid project merge, satisfied prerequisites and no objection or pending change. Then the workbench signals the downstream task once. Later merges only request a sync. Early work cannot bypass dependencies. UE requires a merged registration after independent review.
3. On a requirement change, record the reason, scope and revised criteria on the plan and affected tasks. Mark those tasks pending. Update open reviews or add new pull requests to the same task. Late objections suspend acceptance until verified after correction or rollback.
4. Closed unmerged work remains blocking unless the manager confirms its withdrawal with a reason. Every active task needs a merged result. Merge all remaining pull requests.
5. Test the integrated revisions. Once verification passes with no pending changes or objections, ask the manager in the original Feishu topic whether to finish. Keep the plan and tasks open until confirmation.

## Workflow configuration

Project administrators maintain [the workflow rules](../settings/workflow.json) on the project’s `main`. The workbench applies them to active plans in that project. Changes do not replay completed handoffs. Invalid rules suspend related automation. These fields control current behavior.

| Field | Options |
| --- | --- |
| `reviewAudience` | `manager-and-downstream` contacts the manager and dependents. `manager-and-team` includes every task owner |
| `ordinaryApproval` | `notice` only requires notice. `independent-review` also requires independent approval of the current commit |
| `handoff` | Use `merged` with per-plan dependencies. UE requires a merged registration |
| `dependencies` | `per-plan` uses direct prerequisites approved for each plan. Other values support legacy projects |
| `onChange` | `merge-after-change` needs a later merge. `new-pr-after-change` needs a newly opened and merged pull request |
| `integrationEvidence` | `auto` collects revisions and records. In `required` mode the manager includes both with the first command. |

## Verify and close a plan

With the default `auto` setting, the workbench posts the project revision, the mounted UE revision when present, pull requests by task and test records in the original thread after all active deliveries merge. Check that the evidence covers the current build. The workbench collects existing material. It cannot run the tests or decide whether they pass.

1. The tester submits a Markdown file through a task pull request for the plan. Use `design/`, `app/`, `docs/` or `materials/`. Under `## 实测记录` or `## Integration test results`, describe the actions, observed results and pass or failure. Relative links can point to recordings or logs in the same repository. If a record is missing, supply it through the original task and merge it.
2. After reviewing the checklist and verifying the results, the manager replies with only `联验通过 #12` in that thread. Replace 12 with the plan number. The manager need not copy a SHA or link.
3. Wait for the closing request, then send `确认结项 #12` separately. If a revision, assignment, criterion or delivery changes, review the new checklist and verify again. Closed plans retain their original records.

Send these commands separately in the original Feishu thread. Replace numbers and reasons. Task owners can raise objections. The manager handles other decisions. Revise the plan and affected tasks, and test integrated versions again. Close a pull request before voiding it. The examples below use the default mode.

```text
变更任务 #12 #34 调整验收标准和原因
异议 #12 #34 说明待核对的问题
解除异议 #12 #34 说明核对结果
作废 #12 #56 说明该 PR 作废原因
联验通过 #12
确认结项 #12
```

## Maintaining the project assistant

On the project’s `main`, edit the [workflow](../settings/workflow.json) and [notices and hours](../settings/assistant.json). The [router](../prompts/orchestrator.md), [worker](../prompts/worker.md), [planning](../prompts/planning.md), [communication](../prompts/communication.md) and [delivery](../prompts/delivery.md) prompts contain business instructions. Check changes before publishing, keep notice placeholders and exclude identities, secrets and executable scripts.

The workbench checks about once a minute and uses the validated set on the next model request or workflow operation. Missing or invalid files pause coordination. Fix or revert the project commit to recover. Wording changes preserve sent notices and acceptance. Changes to results, acceptance conditions or owners require another check. The workbench enforces tool permissions, human decisions and independent engineering review.

The template supplies the initial files when the project is created. The workbench never reads later template revisions for this project or opens pull requests for template updates.
