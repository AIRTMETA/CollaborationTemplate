// Run from the project root. No checkout of the main PR branch or local credential copy.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { authorize, registrationPath } from './scope-check.mjs'

const run = (cmd, args, input) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 32 << 20, input, stdio: ['pipe', 'pipe', 'inherit'] }).trim()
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
const link = 'app/ue/project'
const engine = (...args) => git('-C', link, ...args)
assert.equal(engine('rev-parse', '--show-prefix'), '', '请先初始化子模块')
assert.equal(remote(engine('remote', 'get-url', 'origin')).toLowerCase(), ue.toLowerCase(), '工程目标不符')
assert.equal(engine('status', '--porcelain'), '', '请先提交 UE 工作区的修改')
const source = engine('rev-parse', 'HEAD')
const base = api(main + 'commits/main')
const text = path => Buffer.from(api(main + 'contents/' + path + '?ref=' + base.sha).content, 'base64').toString()
const issue = api(main + 'issues/' + task)
const plan = Number(issue.body?.match(/归属计划[：:]\s*#(\d+)/)?.[1])
assert(Number.isSafeInteger(plan) && plan > 0)
// Remember the pair per work branch, including retries after a partial push.
const slot = 'branch.' + engine('symbolic-ref', '--short', 'HEAD') + '.dsh-task-' + task
const remembered = engine('config', '--local', '--get', '--default', '', slot)
const root = 'ue/task-' + task
const existing = repo => JSON.parse(run('gh', ['api', '--paginate', '--slurp',
  'repos/' + repo + '/pulls?state=all&base=main&per_page=100'])).flat()
  .filter(p => p.head.repo?.full_name === repo && (p.head.ref === root || p.head.ref.startsWith(root + '-')))
const reviews = existing(ue)
const deliveries = existing(project)
const same = reviews.find(p => p.head.sha === source)
const previous = reviews.find(p => p.head.ref === remembered)
const reusable = previous?.state === 'open' && !deliveries.some(p => p.head.ref === remembered && p.state !== 'open')
const branch = same?.head.ref ?? (reusable ? remembered :
  reviews.length || deliveries.length ? root + '-' + source.slice(0, 12) : root)
const file = registrationPath(branch, task)
authorize(text('settings/team.yml'), text('settings/scopes.yml'), login, [file, link], issue, api(main + 'issues/' + plan), true)
function find(list) {
  const found = list.filter(p => p.head.ref === branch)
  assert(found.length <= 1 && (!found.length || found[0].user.login === login), '请核对分支和提交者')
  return found[0]
}
function open(repo, body) {
  return api('repos/' + repo + '/pulls', { title: 'UE · ' + issue.title, body, head: branch, base: 'main' })
}
const delivery = find(deliveries)
let review = find(reviews)
assert(!delivery || review, '缺少配对工程 PR')
assert(!delivery || delivery.body.replaceAll('\r', '').startsWith(
  '归属计划 #' + plan + '\n关联任务 #' + task + '\n\n工程评审 ' + review.html_url), '主仓登记关联不符')
if (delivery && review.head.sha === source) {
  const current = JSON.parse(Buffer.from(api(main + 'contents/' + file + '?ref=' + delivery.head.sha).content, 'base64'))
  if (current.source === source && current.review === review.number && (delivery.state === 'open' || delivery.merged_at)) {
    console.log(review.html_url, delivery.html_url)
    process.exit(0)
  }
}
assert(!delivery || delivery.state === 'open', '原登记已关闭，请使用新提交')
assert(!review || review.state === 'open' || (review.merged_at && review.head.sha === source), '工程已关闭，请核对新提交')
if (!review) {
  const upstream = api('repos/' + ue + '/commits/main').sha
  engine('fetch', '--no-tags', 'origin', 'main')
  engine('merge-base', '--is-ancestor', upstream, source)
  assert.notEqual(upstream, source, '请先提交本次改动')
}
engine('config', '--local', slot, branch)
if (review?.head.sha !== source) engine('push', 'origin', 'HEAD:refs/heads/' + branch)
review ??= open(ue, '主仓任务 ' + issue.html_url)
if (review.merged_at && delivery) {
  console.log(review.html_url, delivery.html_url)
  process.exit(0)
}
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
