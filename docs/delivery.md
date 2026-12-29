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
