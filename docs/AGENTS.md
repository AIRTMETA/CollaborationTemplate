# Shared documentation

Follow the [repository instructions](../AGENTS.md). The [documentation map](README.md) routes readers to the authoritative page for each task. Keep each rule in one place. Link to it from other topics.

## Audience and ownership

Write the answer first, one topic per page. Use the directory index for navigation. Explain decisions, constraints and consequences. Keep implementation details near the code. Distinguish verified behavior from proposed changes.

Keep shared instructions independent of local teams and machines. The [project entry](project/README.md) is a placeholder upstream and belongs to the project after creation. Project material, role deliverables, local notes and generated workbench records do not require translations. Do not hand-edit generated records.

## Page format

- Write English originals and sibling Chinese translations ending in `-zh.md`. Use lowercase hyphenated topic names. Keep conventional index and glossary names. Keep instructions in English only, without metadata or a language switch.
- Start reader pages under this directory with exactly two double-quoted metadata fields, `description` followed by `kind`. Summarize the reader's task in the page language. Choose `index` for routing, `background` for context, `standard` for requirements or `guide` for procedures. Root reader pages omit metadata.
- Follow the single top-level heading with a blank line and the language switch shown in the [map](README.md). Use relative links to real files. Link to the matching language and keep paths, commands, literal fields and code samples identical across translations.
- Keep [UE delivery](ue.md) usable when only that pair and the delivery tools are upgraded. Avoid dependencies on pages that older forks do not have.

## Checks

Register new shared page pairs in the [checker](../.github/scripts/verify-docs.mjs) and link them from both maps. Run `node .github/scripts/verify-docs.mjs` and `node --test .github/scripts/verify-docs.test.mjs`. Review meaning, accuracy and the distinction between policy and guidance by hand.
