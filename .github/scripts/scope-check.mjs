import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const link = 'app/ue/project'
const list = value => value.split(',').map(v => v.trim()).filter(Boolean)
const glob = value => new RegExp('^' + value.split('**').map(part =>
  part.split('*').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$')

export function scope(text, author, files, selected) {
  const roles = new Map(), users = new Map()
  let section, restricted = []
  for (const row of text.split(/\r?\n/)) {
    if (!row.trim() || row.trim().startsWith('#')) continue
    const i = row.indexOf(':')
    const key = row.slice(0, i).trim(), value = row.slice(i + 1).trim()
    if (!row.startsWith(' ')) {
      section = key
      if (['deny', 'readonly'].includes(key)) restricted.push(...list(value))
    } else if (section === 'roles') roles.set(key, list(value))
    else if (section === 'users') users.set(key.toLowerCase(), value)
  }
  const assigned = list(users.get(author.toLowerCase()) || '')
  const role = selected ?? (assigned.length === 1 ? assigned[0] : undefined)
  assert(role && assigned.includes(role) && roles.has(role), '账号未获该任务岗位授权')
  const permissions = roles.get(role) || []
  const registration = permissions.includes(link) && permissions.includes('app/ue/deliveries/**')
  const matches = (path, patterns) => patterns.some(p => glob(p).test(path))
  for (const path of files) {
    const ue = path === 'app/ue' || path.startsWith('app/ue/')
    if (ue || path === '.gitmodules') assert(ue && registration, 'UE 路径仅限 UE 登记，子模块配置由管理员维护')
    assert(!matches(path, restricted) && matches(path, roles.get(role) || []), '越界改动 ' + JSON.stringify(path))
  }
  return role
}

export function checkTask(task, plan, role, login) {
  assert.equal(task.body?.match(/^\*\*角色\*\*[：:]/gm)?.length, 1, '任务岗位不唯一')
  assert.equal(task.body?.match(/归属计划[：:]\s*#\d+/g)?.length, 1, '任务计划不唯一')
  assert(!task.pull_request && task.state === 'open' && task.labels.some(l => l.name === 'task'), '需要开放的任务')
  assert(!plan.pull_request && plan.state === 'open' && plan.labels.some(l => l.name === 'plan'), '需要开放的计划')
  assert.equal(task.body.match(/归属计划[：:]\s*#(\d+)/)?.[1], String(plan.number))
  assert.equal(task.body.match(/\*\*角色\*\*[：:]\s*([^·\n]+)/)?.[1].trim(), role.name, '任务岗位不符')
  if (role.order) assert.equal(task.body.match(/^\*\*角色\*\*[：:].*·\s*顺序\s*(\d+)\s*$/m)?.[1], role.order, '任务岗位顺序不符')
  if (task.assignees?.length) assert(task.assignees.some(a => a.login.toLowerCase() === login.toLowerCase()), '任务已分给其他账号')
}

function roleRecord(row) {
  const key = row.split('\n')[0].trim()
  const dir = row.match(/^[ \t]*deliverable_dir:[ \t]*(\S+)/m)?.[1]
  const owner = row.match(/^[ \t]*github:[ \t]*(\S+)/m)?.[1]
  const name = row.match(/^[ \t]*name:[ \t]*(.+)$/m)?.[1].trim()
  const order = row.match(/^[ \t]*order:[ \t]*(\d+)/m)?.[1]
  return { key, name, order, owner, ue: dir === 'app/ue/' || (key === 'ue' && !dir) }
}

export function references(body) {
  const text = String(body || '').replaceAll('\r', '')
  const match = text.match(/^归属计划 #([1-9]\d*)\n关联任务 #([1-9]\d*)(?:\n|$)/)
  assert(match && text.match(/(?:归属计划|关联任务)\s*#\d+/g)?.length === 2, 'PR 前两行须唯一指定归属计划和关联任务')
  return { plan: Number(match[1]), task: Number(match[2]) }
}

// The task selects exactly one role. Ownership of another role never widens this task's scope.
export function authorize(team, rules, login, files, task, plan, ue) {
  const roles = team.split(/^[ \t]*- key:[ \t]*/m).slice(1).map(roleRecord)
  const name = task.body?.match(/^\*\*角色\*\*[：:][ \t]*([^·\n]+)/m)?.[1].trim()
  const matches = roles.filter(r => r.name === name)
  assert(name && matches.length === 1, '任务岗位缺失或重复')
  const role = matches[0]
  assert(role.ue === ue && (role.order || role.key === 'ue'), '任务交付类型或顺序不匹配')
  assert((role.key === 'ue' && !role.owner) || role.owner?.toLowerCase() === login.toLowerCase(), '账号与任务岗位不符')
  checkTask(task, plan, role, login)
  scope(rules, login, files, role.key)
  return role.key
}

export function registrationPath(branch, task) {
  const name = branch.match(/^ue\/task-([1-9]\d*)(?:-[a-f0-9]{12})?$/)
  assert(name && String(task) === name[1], 'UE 分支与任务不匹配')
  return 'app/ue/deliveries/' + branch.slice('ue/task-'.length) + '.yml'
}

export function checkEntry(pr, files, record, mode, sha) {
  const n = String(record.task)
  assert(Number.isSafeInteger(record.task) && record.task > 0 && Number.isSafeInteger(record.plan) && record.plan > 0)
  assert.equal(record.repository, pr.base.repo.full_name + '-ue')
  assert(Number.isSafeInteger(record.review) && record.review > 0)
  const path = registrationPath(pr.head.ref, record.task)
  assert(files.includes(path) && files.every(f => f === path || f === link))
  assert.equal(mode, '160000')
  assert(/^[a-f0-9]{40}$/.test(record.source))
  assert(['candidate', 'registered'].includes(record.phase))
  assert.equal(sha, record.phase === 'candidate' ? record.source : record.pin)
  if (pr.head.ref !== 'ue/task-' + n) {
    assert.equal(pr.body.replaceAll('\r', '').split('\n')[3], '工程评审 https://github.com/' + record.repository + '/pull/' + record.review)
  }
  assert.equal(pr.body.split('\n')[0].trim(), '归属计划 #' + record.plan)
  assert.equal(pr.body.split('\n')[1].trim(), '关联任务 #' + n)
}

// Maintenance commits are checked before a fast-forward. They cannot carry role deliverables.
const maintenanceFiles = new Set([
  'settings/team.yml', 'settings/scopes.yml', 'settings/collaboration.json', 'settings/workflow.json', 'settings/ue.json',
  '.gitmodules', link, 'docs/progress.md', 'docs/events.ndjson',
  'settings/assistant.json', ...['planning','worker','orchestrator','delivery','communication'].map(p => 'prompts/' + p + '.md'),
  'docs/adr/0001-workflow-releases.md', 'docs/adr/0001-workflow-releases-zh.md',
  'AGENTS.md', 'docs/AGENTS.md', 'README.md', 'README-zh.md',
  ...['GLOSSARY', 'docs/README', 'docs/about/README', 'docs/delivery', 'docs/hours', 'docs/ue', 'docs/project/README']
    .flatMap(page => [page + '.md', page + '-zh.md']),
  ...['scope-check', 'scope.test', 'ue-submit', 'verify-docs', 'verify-docs.test'].map(name => '.github/scripts/' + name + '.mjs'),
  '.github/workflows/scope.yml', '.github/workflows/verify-docs.yml',
])

// An upgrade is a verified merge of the official upstream, never a role submission.
const gplV3Blob = 'f288702d2fa16d3cdf0035b15a9fcbc552cd88e7' // GNU GPL version 3, upstream Git blob
export function checkSync({permission, ref, parents, base, upstream, files, modes, clean, licenseBlob}) {
  assert.equal(permission, 'admin', 'An administrator must open template syncs')
  assert.match(upstream, /^[0-9a-f]{40}$/)
  assert.equal(ref, 'template-sync/' + upstream)
  assert.deepEqual(parents, [base, upstream])
  assert(clean, 'Unexpected merge tree')
  assert(files.length && files.length === modes.length && modes.every(mode => mode === '100644'))
  assert(files.every(path => path === 'LICENSE' ? licenseBlob === gplV3Blob : maintenanceFiles.has(path) &&
    /^(?:\.github\/|prompts\/|docs\/(?!project\/|progress\.md|events\.ndjson)|GLOSSARY|AGENTS\.md|settings\/(?:workflow|assistant)\.json)/.test(path)), 'Unsupported sync path')
}

export function checkMaintenance(event, permission, base, parents, files) {
  assert.equal(permission, 'admin', 'Maintenance requires a repository administrator')
  assert(event.created && /^refs\/heads\/workbench\/[a-f0-9]{32}$/.test(event.ref), 'Expected a fresh maintenance branch')
  assert(parents.length >= 1 && parents.length <= 2 && parents[0] === base, 'Project main changed')
  assert(files.length && files.every(file => maintenanceFiles.has(file)), 'Unsupported maintenance change')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH))
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd()
  if (process.env.GITHUB_EVENT_NAME === 'push') {
    const api = async path => {
      const response = await fetch('https://api.github.com/repos/' + process.env.GITHUB_REPOSITORY + path,
        { headers: { authorization: 'Bearer ' + process.env.GH_TOKEN } })
      assert(response.ok, 'Cannot verify maintenance identity or base ' + response.status)
      return response.json()
    }
    const { permission } = await api('/collaborators/' + encodeURIComponent(process.env.GITHUB_ACTOR) + '/permission')
    const base = (await api('/git/ref/heads/main')).object.sha
    const parents = git('show', '-s', '--format=%P', 'HEAD').split(' ')
    checkMaintenance(event, permission, base, parents,
      git('diff', '--no-renames', '--name-only', '-z', parents[0], 'HEAD').split('\0').filter(Boolean))
    console.log('Maintenance scope passed')
  } else await checkPull(event.pull_request)
}

async function checkPull(pr) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
  assert.equal(pr.head.repo.full_name, pr.base.repo.full_name)
  const head = pr.head.sha
  const files = git('diff', '--no-renames', '--name-only', '-z', pr.base.sha + '...' + head).split('\0').filter(Boolean)
  if (pr.head.ref.startsWith('template-sync/')) {
    const api = async path => {
      const r = await fetch('https://api.github.com/repos/' + path,
        { headers: { authorization: 'Bearer ' + process.env.GH_TOKEN } })
      assert(r.ok, 'Cannot verify the sync origin')
      return r.json()
    }
    const repo = pr.base.repo.full_name
    const {permission} = await api(repo + '/collaborators/' + encodeURIComponent(pr.user.login) + '/permission')
    const upstream = pr.head.ref.slice('template-sync/'.length)
    assert.match(upstream, /^[a-f0-9]{40}$/)
    const source = 'AIRTMETA/CollaborationTemplate'
    const main = (await api(source + '/git/ref/heads/main')).object.sha
    const parents = git('show','-s','--format=%P',head).trim().split(' ')
    const base = parents[0]
    assert.equal(parents[1],upstream)
    git('merge-base','--is-ancestor',base,pr.base.sha)
    if (main !== upstream) assert.equal((await api(source + '/compare/' + upstream + '...' + main + '?per_page=1')).status,'ahead')
    const expected = git('merge-tree','--write-tree',base,upstream).trim().split('\n')[0]
    const modes = files.map(path => git('ls-tree',head,'--',path).split(' ')[0])
    let licenseBlob
    if (files.includes('LICENSE')) {
      assert(!git('ls-tree',pr.base.sha,'--','LICENSE').trim(), 'Cannot replace a project license')
      licenseBlob = git('rev-parse',head+':LICENSE').trim()
    }
    checkSync({permission,ref:pr.head.ref,parents,base,upstream,files,modes,licenseBlob,clean:expected === git('rev-parse',head+'^{tree}').trim()})
    console.log('Verified upstream template sync')
    return
  }
  const {task, plan} = references(pr.body)
  const ue = files.some(path => path === 'app/ue' || path.startsWith('app/ue/')) || pr.head.ref.startsWith('ue/task-')
  if (ue) {
    const path = registrationPath(pr.head.ref, task)
    assert(!git('ls-tree', pr.base.sha, '--', path).trim(), '禁止覆盖已有登记')
    const record = JSON.parse(git('show', head + ':' + path))
    const [mode, , sha] = git('ls-tree', head, '--', link).split(/\s+/)
    checkEntry(pr, files, record, mode, sha)
  }
  const issue = async n => {
    const res = await fetch('https://api.github.com/repos/' + pr.base.repo.full_name + '/issues/' + n,
      { headers: { authorization: 'Bearer ' + process.env.GH_TOKEN } })
    assert(res.ok, '读取主仓 Issue 失败 ' + res.status)
    return res.json()
  }
  const [assignment, project] = await Promise.all([issue(task), issue(plan)])
  const role = authorize(readFileSync('settings/team.yml', 'utf8'), readFileSync('settings/scopes.yml', 'utf8'),
    pr.user.login, files, assignment, project, ue)
  console.log('scope ok', role, files.length)
}
