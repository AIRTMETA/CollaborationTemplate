---
description: "Reconcile overlapping task intervals and distinguish a recorded submission from acceptance."
kind: "guide"
---

# Response time

[English](hours.md) | [中文](hours-zh.md)

The hours dashboard displays manager and member names from the local Feishu roster. Accounts identify people across roles. Keep Feishu names and IDs out of public repositories.

The project’s reporting policy in [assistant settings](../settings/assistant.json) selects `hours.start` (`requirement_start` or `plan_published`) and `hours.end` (`submitted` or `first_merge`). The workbench recalculates role and person reports for open and closed plans from original events. Missing events stay unknown. The example uses the default policy.

By default, role detail preserves the elapsed interval from plan publication to the first linked pull request in the project repository. Revisions do not restart the clock. UE engineering review and project registration count as a single submission. Waiting is included.

## Example for one contributor

| Task | Plan published | First submission | Role time |
| --- | --- | --- | --- |
| Frontend | 09:00 | 10:00 | 60 min |
| Backend | 09:00 | 10:30 | 90 min |

The two roles total 150 minutes. The same GitHub account in the same project covers 09:00 to 10:30 once, so the person total is **90 minutes**. Separate projects are calculated independently.

## Check a discrepancy

Open the project’s personnel hours view. Match the plan, task and first submission to the role detail. The workbench excludes stopped plans and tasks, separates unknown owners and omits intervals with missing or invalid timestamps. Management waiting time is reported separately. A recorded submission time alone does not indicate acceptance.
