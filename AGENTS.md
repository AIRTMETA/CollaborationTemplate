# CollaborationTemplate

Use the [documentation map](docs/README.md) to find the page that owns a rule. Read [project context](docs/project/README.md) before working in a project fork. Use the [glossary](GLOSSARY.md) for shared terms.

## Scope of a change

- Keep the upstream template reusable. Never add project identities, secrets, private material, a live engineering pointer or generated workbench records to the template.
- In a project, check the assigned task, [roster](settings/team.yml) and [permitted paths](settings/scopes.yml). Follow the [delivery rules](docs/delivery.md) or the [UE procedure](docs/ue.md) as appropriate.
- Treat generated settings and progress records as workbench output. Correct the source of a discrepancy. Keep local project decisions in the project fork.
- Respect the boundary between template maintenance and role delivery. A documentation check cannot authorize a change outside a role’s scope.

## Verification

Follow the [documentation rules](docs/AGENTS.md) for shared reader documents. For delivery tooling, run the [scope tests](.github/scripts/scope.test.mjs) with `node --test .github/scripts/scope.test.mjs`. Report what you ran and any checks still outstanding.

The workbench forks the latest template `main` when it creates a project. After creation, maintain assistant prompts, workflow settings and reporting rules on the project's own `main` as described in the [delivery guide](docs/delivery.md). Template updates apply only to future projects. Keep both language versions of the UE guide usable together.
