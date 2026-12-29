// Run from the project root. No checkout of the main PR branch or local credential copy.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { checkTask, scope, ueRole } from './scope-check.mjs'

const run = (cmd, args, input) => execFileSync(cmd, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'inherit'] }).trim()
const git = (...args) => run('git', args)
const api = (path, body, method = 'POST') => JSON.parse(run('gh', ['api', path, ...(body ? ['-X', method, '--input', '-'] : [])], body && JSON.stringify(body)))
const remote = url => {
  const name = url.match(/^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?$/i)?.[1]
  assert(name, 'origin 需要指向 GitHub')
  return name
}
const task = Number(process.argv[2])
assert(Number.isSafeInteger(task) && task > 0, '用法 node .github/scripts/ue-submit.mjs <主仓任务号>')
const project = api('repos/' + remote(git('remote', 'get-url', 'origin'))).full_name
const ue = project + '-ue'
const main = 'repos/' + project + '/'
const login = api('user').login
const branch = 'ue/task-' + task
const file = 'app/ue/deliveries/' + task + '.yml'
const link = 'app/ue/project'
const engine = (...args) => git('-C', link, ...args)
assert.equal(engine('rev-parse', '--show-prefix'), '', '请先初始化子模块')
assert.equal(remote(engine('remote', 'get-url', 'origin')).toLowerCase(), ue.toLowerCase(), '工程目标不符')
assert.equal(engine('status', '--porcelain'), '', '请先提交 UE 工作区的修改')
const source = engine('rev-parse', 'HEAD')
const base = api(main + 'commits/main')
const text = path => Buffer.from(api(main + 'contents/' + path + '?ref=' + base.sha).content, 'base64').toString()
const key = scope(text('settings/scopes.yml'), login, [file, link])
const issue = api(main + 'issues/' + task)
const plan = Number(issue.body?.match(/归属计划[：:]\s*#(\d+)/)?.[1])
assert(Number.isSafeInteger(plan) && plan > 0)
checkTask(issue, api(main + 'issues/' + plan), ueRole(text('settings/team.yml'), key, login), login)

function existing(repo) {
  const prs = api('repos/' + repo + '/pulls?state=all&base=main&head=' + repo.split('/')[0] + ':' + encodeURIComponent(branch))
  assert(prs.length <= 1 && (!prs.length || prs[0].state === 'open' && prs[0].user.login === login),
    '已有关闭、合并或他人创建的 PR，请先核查，禁止重复登记')
  return prs[0]
}
function open(repo, body) {
  return api('repos/' + repo + '/pulls', { title: 'UE · ' + issue.title, body, head: branch, base: 'main' })
}
const delivery = existing(project)
let review = existing(ue)
engine('push', 'origin', 'HEAD:refs/heads/' + branch)
review ??= open(ue, '主仓任务 ' + issue.html_url)
console.log(review.html_url)
const record = { task, plan, repository: ue, review: review.number, source, phase: 'candidate' }
const ref = 'heads/' + branch
const prior = api(main + 'git/matching-refs/' + ref).find(r => r.ref === 'refs/' + ref)
if (delivery) assert.equal(delivery.head.sha, prior?.object.sha, '分支已变化，请重试')
const parent = prior ? api(main + 'commits/' + prior.object.sha) : base
const tree = api(main + 'git/trees', { base_tree: parent.commit.tree.sha, tree: [
  { path: link, mode: '160000', type: 'commit', sha: source },
  { path: file, mode: '100644', type: 'blob', content: JSON.stringify(record, null, 2) + '\n' },
] })
if (tree.sha !== parent.commit.tree.sha) {
  const commit = api(main + 'git/commits', { message: 'UE candidate for task ' + task, tree: tree.sha, parents: [parent.sha] })
  if (prior) api(main + 'git/refs/' + ref, { sha: commit.sha, force: false }, 'PATCH')
  else api(main + 'git/refs', { ref: 'refs/' + ref, sha: commit.sha })
}
const result = delivery ?? open(project, '归属计划 #' + plan + '\n关联任务 #' + task + '\n\n工程评审 ' + review.html_url)
console.log(result.html_url)
