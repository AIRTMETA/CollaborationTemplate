# 项目协作

由 AIRTMETA/CollaborationTemplate 派生。工作台在项目创建时写入实际团队和可写范围。模板不包含成员资料、凭据或具体项目的 UE 指针。

| 目录 | 用途 |
| --- | --- |
| `materials/`、`analysis/` | 客户原始材料与需求分析 |
| `design/` | 产品、设计与视觉交付 |
| `app/` | 前端（app/web/）、后端（app/api/）与 UE 登记 |
| `settings/` | 岗位、权限和派生基线 |
| `docs/` | 进度、事件和协作说明 |
| `.github/` | GitHub Actions 与交付工具 |

按 `settings/team.yml` 接单，在 `settings/scopes.yml` 允许的目录内提交。计划和任务都在本仓。一人可以兼任多岗，每个任务单独提交。结果 PR 正文前两行分别写 `归属计划 #N` 和 `关联任务 #M`，返工更新同一 PR。进度由工作台维护在 `docs/progress.md`。

UE 项目按需启用独立工程仓和子模块，见 [UE 协作](docs/ue.md)。其他岗位按原流程直接在本仓交付。
