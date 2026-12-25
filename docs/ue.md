# UE 岗位交付

## 工程准备

项目管理员启用 UE 后，`app/ue/project` 指向本项目的独立工程。普通成员按需检出，默认克隆主仓不会下载 UE 工程。Git LFS 和插件私有仓权限需要在首次取源码前就绪。

```powershell
git lfs install
git submodule update --init --recursive -- app/ue/project
git -C app/ue/project lfs pull
git -C app/ue/project switch -c work/my-feature
```

## 发起交付

在工程内完成本地提交后，回到项目主仓根目录，使用自己的 GitHub CLI 登录和 Git 凭据。以下示例的 15 是主仓任务 Issue 号。

```powershell
node .github/scripts/ue-submit.mjs 15
```

工具校验岗位和任务，推送工程 HEAD，创建或更新工程评审 PR 和主仓登记 PR。返工再次运行同一命令。不支持强推改写已提交历史。遇到中断可原样重试。工作台只用主仓 PR 首次创建时间记录一次交付。

工程评审人审核当前提交并将工程 PR 合并到 main。工作台核对批准、检查结果和祖先关系，自动在登记分支写入实际合并版本。等待 Actions 的 scope 通过并完成项目验收，按原流程由协调者合并主仓登记 PR。禁止直接合并候选版本。多个任务并行时保留已纳入的更新版本。

`app/ue/deliveries/<任务号>.yml` 留存本任务的评审和版本信息。检出整套项目时始终以主仓的子模块指针为准。上游升级从工程仓单独评审，禁止把模板地址用作项目子模块。
