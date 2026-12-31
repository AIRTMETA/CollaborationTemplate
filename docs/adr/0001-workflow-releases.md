---
description: "Understand why project policy and repository tools have different release paths."
kind: "background"
---

# Separate workflow policy from tool releases

[English](0001-workflow-releases.md) | [中文](0001-workflow-releases-zh.md)

All active plans follow one validated version of the shared policy. A policy change can alter instructions and recalculate reports without rewriting a project. Executable tools affect developer machines and automation. The gateway therefore opens a separate pull request to sync a fork when tools change. A maintainer reviews the upstream changes and merges them manually.
