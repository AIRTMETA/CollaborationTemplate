import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const link = 'app/ue/project'
const list = value => value.split(',').map(v => v.trim()).filter(Boolean)
const glob = value => new RegExp('^' + value.split('**').map(part =>
  part.split('*').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$')

export function scope(text, author, files) {
  const roles = new Map(), users = new Map()
  let section, restricted = [], bypass = []
  for (const row of text.split(/\r?\n/)) {
    if (!row.trim() || row.trim().startsWith('#')) continue
    const i = row.indexOf(':')
    const key = row.slice(0, i).trim(), value = row.slice(i + 1).trim()
    if (!row.startsWith(' ')) {
      section = key
      if (['deny', 'readonly'].includes(key)) restricted.push(...list(value))
      if (key === 'bypass') bypass = list(value)
    } else if (section === 'roles') roles.set(key, list(value))
    else if (section === 'users') users.set(key.toLowerCase(), value)
  }
  const role = users.get(author.toLowerCase())
  const permissions = roles.get(role) || []
  const registration = permissions.includes(link) && permissions.includes('app/ue/deliveries/**')
  const matches = (path, patterns) => patterns.some(p => glob(p).test(path))
  for (const path of files) {
    const ue = path === 'app/ue' || path.startsWith('app/ue/')
    if (ue || path === '.gitmodules') assert(ue && registration, 'UE 路径仅限 UE 登记，子模块配置由管理员维护')
    else if (bypass.includes(author)) continue
    assert(!matches(path, restricted) && matches(path, roles.get(role) || []), '越界改动 ' + JSON.stringify(path))
  }
  return role
}

export function checkTask(task, plan, role, login) {
  assert(!task.pull_request && task.state === 'open' && task.labels.some(l => l.name === 'task'), '需要开放的任务')
  assert(!plan.pull_request && plan.state === 'open' && plan.labels.some(l => l.name === 'plan'), '需要开放的计划')
  assert.equal(task.body.match(/归属计划[：:]\s*#(\d+)/)?.[1], String(plan.number))
  assert.equal(task.body.match(/\*\*角色\*\*[：:]\s*([^·\n]+)/)?.[1].trim(), role.name, '任务岗位不符')
  if (role.order) assert.equal(task.body.match(/^\*\*角色\*\*[：:].*·\s*顺序\s*(\d+)\s*$/m)?.[1], role.order, '任务岗位顺序不符')
  if (task.assignees?.length) assert(task.assignees.some(a => a.login.toLowerCase() === login.toLowerCase()), '任务已分给其他账号')
}

export function ueRole(team, key, login) {
  const rows = team.split(/^[ \t]*- key:[ \t]*/m).slice(1)
  const entries = rows.filter(block => block.split('\n')[0].trim() === key)
  assert.equal(entries.length, 1, 'UE 岗位缺失或重复')
  const row = entries[0]
  const dir = row.match(/^\s*deliverable_dir:\s*(\S+)/m)?.[1]
  const owner = row.match(/^[ \t]*github:[ \t]*(\S+)/m)?.[1]
  const name = row.match(/^[ \t]*name:[ \t]*(.+)$/m)?.[1].trim()
  const order = row.match(/^\s*order:\s*(\d+)/m)?.[1]
  const legacy = key === 'ue'
  assert(name && (dir === 'app/ue/' || (legacy && !dir)), '未配置 UE 岗位')
  assert((legacy && !owner) || owner?.toLowerCase() === login.toLowerCase(), '登记账号与 UE 岗位不符')
  assert(order || legacy, '缺少岗位顺序')
  return { name, order }
}

export function checkEntry(pr, files, record, mode, sha) {
  const n = pr.head.ref.match(/^ue\/task-([1-9]\d*)$/)?.[1]
  assert(n && String(record.task) === n && Number.isSafeInteger(record.plan) && record.plan > 0)
  assert.equal(record.repository, pr.base.repo.full_name + '-ue')
  assert(Number.isSafeInteger(record.review) && record.review > 0)
  const path = 'app/ue/deliveries/' + n + '.yml'
  assert(files.includes(path) && files.every(f => f === path || f === link))
  assert.equal(mode, '160000')
  assert(/^[a-f0-9]{40}$/.test(record.source))
  assert(['candidate', 'registered'].includes(record.phase))
  assert.equal(sha, record.phase === 'candidate' ? record.source : record.pin)
  assert.equal(pr.body.split('\n')[0].trim(), '归属计划 #' + record.plan)
  assert.equal(pr.body.split('\n')[1].trim(), '关联任务 #' + n)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pr = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH)).pull_request
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
  assert.equal(pr.head.repo.full_name, pr.base.repo.full_name)
  const head = pr.head.sha
  const files = git('diff', '--no-renames', '--name-only', '-z', pr.base.sha + '...' + head).split('\0').filter(Boolean)
  const role = scope(readFileSync('settings/scopes.yml', 'utf8'), pr.user.login, files)
  if (files.some(path => path.startsWith('app/ue/')) || pr.head.ref.startsWith('ue/task-')) {
    assert(role, '缺少岗位映射')
    const task = pr.head.ref.match(/^ue\/task-([1-9]\d*)$/)?.[1]
    assert(task)
    const record = JSON.parse(git('show', head + ':app/ue/deliveries/' + task + '.yml'))
    const [mode, , sha] = git('ls-tree', head, '--', link).split(/\s+/)
    checkEntry(pr, files, record, mode, sha)
    const issue = async n => {
      const res = await fetch('https://api.github.com/repos/' + pr.base.repo.full_name + '/issues/' + n,
        { headers: { authorization: 'Bearer ' + process.env.GH_TOKEN } })
      assert(res.ok, '读取主仓 Issue 失败 ' + res.status)
      return res.json()
    }
    checkTask(await issue(task), await issue(record.plan), ueRole(readFileSync('settings/team.yml', 'utf8'), role, pr.user.login), pr.user.login)
    console.log('UE', record.phase, record.review, sha)
  }
  console.log('scope ok', files.length)
}
