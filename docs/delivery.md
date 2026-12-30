---
description: "Use one task to select one role and verify the allowed paths before opening a pull request."
kind: "standard"
---

# Task and delivery rules

[English](delivery.md) | [中文](delivery-zh.md)

## Assign one role per task

Create a `plan` issue with the goal, dependencies and acceptance criteria. Create a separate `task` issue for each role involved. Assign the role’s GitHub account. Copy the role name and order from [the roster](../settings/team.yml).

For example, a frontend task for plan 12 can include these lines. Replace the example login and order with the project values. Preserve the Chinese field names and separators.

```text
归属计划：#12
**角色**：前端 · example-user · 顺序 3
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

If `scope` fails, check the two references, the assigned account, role order and every changed path. Move unrelated changes to their own task. Push corrections to the original branch. A passing check confirms submission eligibility. The reviewer still assesses the deliverable against the plan.

## Handoff and completion

Create one plan per requirement. Each task belongs to one plan and can have multiple project pull requests. Each pull request belongs to one task. Avoid issue-closing keywords. Declare multiple dependencies with `依赖任务：#33, #32` on the task or use role order by default.

1. The workbench requests review by downstream roles and the manager in the original Feishu topic. After notification, successful checks and resolution of objections, anyone with merge access may merge an ordinary pull request without waiting for replies.
2. Hand off each usable increment only after the project merge lands. Notify downstream roles to update after later merges. Other changes may still be pending. UE requires independent engineering review and one handoff after registration merges.
3. On a requirement change, record the reason, scope and revised criteria on the plan and affected tasks. Mark those tasks pending. Update open reviews or add new pull requests to the same task. Late objections suspend acceptance until verified after correction or rollback.
4. Closed unmerged work remains blocking unless the manager confirms its withdrawal with a reason. Every active task needs a merged result. Merge all remaining pull requests.
5. Test the integrated revisions. Once verification passes with no pending changes or objections, ask the manager in the original Feishu topic whether to finish. Keep the plan and tasks open until confirmation.

## Workflow configuration

Administrators edit [the upstream rules](../settings/workflow.json). Connected workbenches periodically read `AIRTMETA/CollaborationTemplate` on `main` for all active plans. Project copies record the creation or sync version. Changes do not replay completed handoffs. Invalid rules suspend related automation. The earlier examples describe the release defaults. These fields control current behavior.

| Field | Options |
| --- | --- |
| `reviewAudience` | `manager-and-downstream` contacts the manager and dependents. `manager-and-team` includes every task owner |
| `ordinaryApproval` | `notice` only requires notice. `independent-review` also requires independent approval of the current commit |
| `handoff` | `merged` starts after merge. `submitted` permits an ordinary start at review. UE always waits for registration merge |
| `dependencies` | `explicit-or-order` falls back to role order. `explicit` follows declared dependencies only |
| `onChange` | `merge-after-change` needs a later merge. `new-pr-after-change` needs a newly opened and merged pull request |

Send these commands separately in the original Feishu thread. Replace numbers and reasons. Task owners can raise objections. The manager handles other decisions. Revise the plan and affected tasks, and test integrated versions again. Close a pull request before voiding it. Include real revisions and evidence. Wait for the closing request before confirming.

```text
变更任务 #12 #34 调整验收标准和原因
异议 #12 #34 说明待核对的问题
解除异议 #12 #34 说明核对结果
作废 #12 #56 说明该 PR 作废原因
联验通过 #12 合入版本与实测证据
确认结项 #12
```
