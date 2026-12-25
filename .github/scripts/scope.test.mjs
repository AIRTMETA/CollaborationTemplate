import test from 'node:test'
import assert from 'node:assert/strict'
import { scope, checkEntry, checkTask, ueRole } from './scope-check.mjs'
const rules = 'roles:\n  web: app/**\n  ue: app/ue/project, app/ue/deliveries/**\nusers:\n  A: web\n  B: ue\ndeny: .github/**, .gitmodules'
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
  const role = ueRole('roles:\n  - key: ue\n    name: UE 岗\n    order: 3')
  const task = { state: 'open', labels: [{name: 'task'}], body: '归属计划：#1\n**角色**：UE 岗 · 工程师 · 顺序 3' }
  const plan = { state: 'open', labels: [{name: 'plan'}], number: 1 }
  checkTask(task, plan, role, 'B')
  assert.throws(() => checkTask(task, { ...plan, state: 'closed' }, role, 'B'))
})
