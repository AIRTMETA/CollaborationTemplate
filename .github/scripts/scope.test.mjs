import test from 'node:test'
import assert from 'node:assert/strict'
import { checkMaintenance, scope, checkEntry, checkTask, authorize, references } from './scope-check.mjs'
const rules = 'roles:\n  web: app/**\n  ue: app/ue/project, app/ue/deliveries/**\nusers:\n  A: web\n  B: ue\ndeny: .github/**, .gitmodules'
test('only a fresh admin maintenance branch at the current base may publish shared files', () => {
  const event = { created: true, ref: 'refs/heads/workbench/' + 'a'.repeat(32) }
  const paths = ['docs/hours-zh.md', 'docs/AGENTS.md', '.github/workflows/verify-docs.yml', 'settings/team.yml']
  checkMaintenance(event, 'admin', 'base', ['base', 'release'], paths)
  assert.throws(() => checkMaintenance(event, 'write', 'base', ['base'], paths))
  assert.throws(() => checkMaintenance(event, 'admin', 'other', ['base'], paths))
  assert.throws(() => checkMaintenance({ ...event, created: false }, 'admin', 'base', ['base'], paths))
  for (const path of ['LICENSE', 'app/web/a', 'app/ue/deliveries/1.yml', '.github/workflows/new.yml', 'materials/file']) {
    assert.throws(() => checkMaintenance(event, 'admin', 'base', ['base'], [...paths, path]))
  }
})

test('role scopes and reserved paths', () => {
  assert.equal(scope(rules, 'A', ['app/中文.js']), 'web')
  assert.equal(scope(rules, 'b', ['app/ue/project']), 'ue')
  for (const p of ['app/ue/project', 'app/ue', 'app/ue/deliveries/3.yml', '.gitmodules', '.github/scripts/x']) {
    assert.throws(() => scope(rules, 'A', [p]))
  }
  assert.throws(() => scope(rules, 'B', ['app/api/a']))
})
test('UE delivery must pin the intended project and task', () => {
  const pr = { head: { ref: 'ue/task-3' }, base: { repo: { full_name: 'org/proj' } }, body: '归属计划 #1\n关联任务 #3' }
  const sha = 'a'.repeat(40)
  const record = { task: 3, plan: 1, source: sha, phase: 'candidate', repository: 'org/proj-ue', review: 5 }
  const check = (r, mode) => checkEntry(pr, ['app/ue/deliveries/3.yml'], r, mode, sha)
  check(record, '160000')
  assert.throws(() => check(record, '040000'))
  assert.throws(() => check({ ...record, task: 4 }, '160000'))
  assert.throws(() => check({ ...record, repository: 'org/template' }, '160000'))
  const role = { name: 'UE 岗', order: '3' }
  const task = { state: 'open', labels: [{name: 'task'}], body: '归属计划：#1\n**角色**：UE 岗 · 工程师 · 顺序 3' }
  const plan = { state: 'open', labels: [{name: 'plan'}], number: 1 }
  checkTask(task, plan, role, 'B')
  assert.throws(() => checkTask(task, { ...plan, state: 'closed' }, role, 'B'))
})

test('two UE roles share a gitlink but cannot claim each other’s task', () => {
  const team = 'roles:\n  - key: ue-code\n    name: UE 程序\n    order: 2\n    github: coder\n    deliverable_dir: app/ue/\n' +
    '  - key: ue-art\n    name: UE 场景美术\n    order: 3\n    github: art\n    deliverable_dir: app/ue/'
  const paths = 'app/ue/project, app/ue/deliveries/**'
  const scopes = 'roles:\n  ue-code: ' + paths + '\n  ue-art: ' + paths + '\nusers:\n  coder: ue-code\n  art: ue-art'
  const plan = { number: 1, state: 'open', labels: [{ name: 'plan' }] }
  const task = { state: 'open', labels: [{ name: 'task' }], body: '归属计划：#1\n**角色**：UE 场景美术 · art · 顺序 3' }
  const submit = (login, t = task) => authorize(team, scopes, login, ['app/ue/project','app/ue/deliveries/4.yml'], t, plan, true)
  assert.equal(submit('Art'), 'ue-art')
  assert.throws(() => submit('coder'))
  assert.throws(() => submit('art', { ...task, body: task.body.replace('顺序 3', '顺序 2') }))
  assert.throws(() => submit('art', { ...task, assignees: [{login:'coder'}] }))
  assert.throws(() => scope(scopes, 'art', ['app/ue/project/Config/game.ini']))
  assert.throws(() => scope(scopes, 'coder', ['app/web/index.js']))
})

test('one author can submit four tasks, never a union of permissions', () => {
  const keys = ['web','api','code','art']
  const team = 'roles:\n' + keys.map((k,i) => '  - key: ' + k + '\n    name: ' + k + '\n    order: ' + (i+1) +
    '\n    github: Dev\n    deliverable_dir: app/' + (i < 2 ? k : 'ue') + '/').join('\n')
  const rules = 'roles:\n  web: app/web/**\n  api: app/api/**\n  code: app/ue/project, app/ue/deliveries/**\n' +
    '  art: app/ue/project, app/ue/deliveries/**\nusers:\n  DEV: web, api, code, art\nbypass: Dev'
  const plan = { number: 1, labels: [{name:'plan'}], state:'open' }
  function submit(i, paths, asUE = i > 1) {
    const task = { state: 'open', labels: [{name:'task'}], assignees:[{login:'dev'}],
      body: '归属计划：#1\n**角色**：' + keys[i] + ' · Dev · 顺序 ' + (i+1) }
    return authorize(team,rules,'Dev',paths,task,plan,asUE)
  }
  assert.equal(submit(0, ['app/web/a']), 'web')
  assert.equal(submit(1, ['app/api/b']), 'api')
  for (const i of [2,3]) assert.equal(submit(i, ['app/ue/project']), keys[i])
  for (const file of ['settings/workflow.json', 'settings/assistant.json', 'prompts/planning.md', '.github/scripts/scope-check.mjs', 'LICENSE']) {
    assert.throws(() => submit(0, ['app/web/a', file]))
  }
  assert.throws(() => submit(0, ['app/web/a','app/api/b']))
  assert.throws(() => submit(0, ['app/ue/project'], true))
  assert.throws(() => submit(2, ['app/ue/project'], false))
  assert.throws(() => submit(2, ['app/api/b']))
  assert.throws(() => scope(rules,'Dev',['app/api/b']))
  assert.deepEqual(references('归属计划 #1\r\n关联任务 #42'), {plan:1,task:42})
  for (const bad of ['', '归属计划 #1','归属计划 #1\n关联任务 #2\n关联任务 #3']) assert.throws(() => references(bad))
})

test('separate registrations for one task cannot replace a previous file or use another review', () => {
  const file = 'app/ue/deliveries/34-abcdef012345.yml'
  const pr = { head: { ref: 'ue/task-34-abcdef012345' }, base: { repo: { full_name: 'org/p' } },
    body: '归属计划 #1\n关联任务 #34\n\n工程评审 https://github.com/org/p-ue/pull/8' }
  const r = { task: 34, plan: 1, source: 'a'.repeat(40), phase: 'candidate', repository: 'org/p-ue', review: 8 }
  const check = (paths, record = r) => checkEntry(pr, paths, record, '160000', r.source)
  check([file, 'app/ue/project'])
  assert.throws(() => check([file, 'app/ue/deliveries/34.yml']))
  assert.throws(() => check([file], { ...r, review: 7 }))
  assert.throws(() => check([file], { ...r, task: 35 }))
  pr.head.ref += '/bad'
  assert.throws(() => check([file]))
})

test('a role key replaces order and never grants sibling scopes', () => {
  const team = 'roles:\n  - key: web\n    name: 前端\n    github: A\n    deliverable_dir: app/web/'
  const plan = { number: 1, state: 'open', labels: [{name:'plan'}] }
  const body = '归属计划：#1\n**角色**：前端 · A\n岗位标识：web\n依赖任务：#3、#4'
  const run = (text, assignees = [{login:'A'}]) => authorize(team, rules, 'A', ['app/web/screen.html'],
    { body: text, state: 'open', labels: [{name:'task'}], assignees }, plan, false)
  assert.equal(run(body), 'web')
  assert.throws(() => run(body.replace('：web','：ue')))
  assert.throws(() => run(body + '\n岗位标识：web'))
  assert.throws(() => run(body, []))
})
