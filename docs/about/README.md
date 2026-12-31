---
description: "Decide where shared rules, project decisions and engineering assets belong before creating or updating a fork."
kind: "background"
---

# Template and project responsibilities

[English](README.md) | [中文](README-zh.md)

## Template license

The scripts, workflows, configuration, prompts and documentation supplied with this template are licensed under the [GNU General Public License, version 3 only](../../LICENSE) (`GPL-3.0-only`). Commercial use is permitted. When distributing a covered work, retain the required notices and include the license. Distribute covered modifications under the same terms and meet the corresponding source requirements when distributing object code.

Independent project code, materials and assets do not fall under this license merely because they share a fork with the template. Check their terms separately, including those of any linked UE repository. If you incorporate template content into a deliverable, review the license before distribution.

## Create a project

Use the workbench to create a public fork of `AIRTMETA/CollaborationTemplate`. The workbench records the starting revision in `settings/collaboration.json` and initializes the team and permissions. A bare fork alone lacks that setup.

Start with product, design, frontend and backend roles as needed. One member can take several roles. Add the first UE role at creation or later to seed a private engineering repository from the selected `ModularStudio` revision. Further UE roles share the existing repository and version.

## Place a change

| Area | Maintainer and purpose |
| --- | --- |
| `materials/` and `analysis/` | Project team. Publicly shareable source material and requirements analysis. |
| `design/` and `app/` | Contributors. Follow the [task-specific delivery paths](../delivery.md). |
| `settings/` | Workbench. Manage assignments and permissions through project settings. |
| `docs/` | Shared guidance, [project context](../project/README.md) and generated records have different owners. |
| `.github/` | Template maintainers. Delivery tools and automated checks. |

## Upgrade a project

An upstream change does not update an existing project by itself. Review the proposed changes against the recorded baseline. The workbench syncs shared bilingual guides, the glossary, contributor instructions, delivery tools and documentation checks. The homepage and `docs/project/` belong to the project. It preserves independent project edits and stops on conflicting changes. Do not replace a customized project tree with a fresh template checkout.

An engineering template upgrade goes through the project’s engineering repository. Review the engineering changes there and keep the project repository linked to its own engineering repository.
