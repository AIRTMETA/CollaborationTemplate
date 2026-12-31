---
description: "Understand why a fork owns its rules after creation."
kind: "background"
---

# Keep each project’s rules in its own repository

[English](0001-workflow-releases.md) | [中文](0001-workflow-releases-zh.md)

Changing one shared policy could alter plans and historical reports across unrelated projects. A project now starts from the latest template `main` and reads its own `main` thereafter. This replaces the shared policy and automatic tool upgrade requests.

Project administrators can change instructions and recalculate reports in their project without affecting others. They also decide which later template changes to adopt and must review those changes themselves.
