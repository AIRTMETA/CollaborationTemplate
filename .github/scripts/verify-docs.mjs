import { existsSync, readFileSync } from 'node:fs'
import { posix as path } from 'node:path'
import { pathToFileURL } from 'node:url'

// Explicit ownership keeps project notes, delivery artifacts and generated records out of CI.
const originals = [
  'README.md', 'GLOSSARY.md', 'docs/README.md', 'docs/about/README.md',
  'docs/project/README.md', 'docs/delivery.md', 'docs/ue.md', 'docs/hours.md', 'docs/adr/0001-workflow-releases.md',
]
const english = file => file.replace(/-zh\.md$/, '.md')
const chinese = file => file.replace(/\.md$/, '-zh.md')
const pages = originals.flatMap(file => [file, chinese(file)])
const instructions = ['AGENTS.md', 'docs/AGENTS.md']
const front = /^---\ndescription: ("(?:[^"\\\n]|\\.)+")\nkind: "(index|background|standard|guide)"\n---\n\n/
const slug = heading => heading.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-')

export function verify(read, exists, project = false) {
  const errors = [], records = new Map()
  const report = (file, problem) => errors.push(file + ' — ' + problem)
  const rulesFile = 'settings/workflow.json'
  try {
    const policy = JSON.parse(read(rulesFile))
    const fields = {
      version: [1], reviewAudience: ['manager-and-downstream', 'manager-and-team'],
      ordinaryApproval: ['notice', 'independent-review'], handoff: ['merged', 'submitted'],
      dependencies: ['explicit-or-order', 'explicit', 'per-plan'], onChange: ['merge-after-change', 'new-pr-after-change'],
      integrationEvidence: ['required','auto'], completion: ['manager'], ueReview: ['non-author'], results: ['all-nonvoid'],
    }
    if ((policy.dependencies === 'per-plan' && policy.handoff !== 'merged') ||
        Object.keys(fields).length !== Object.keys(policy).length ||
        Object.entries(fields).some(([k, choices]) => !choices.includes(policy[k]))) report(rulesFile, 'unsupported workflow rule')
  } catch { report(rulesFile, 'missing or invalid workflow rules') }
  const assistant = 'settings/assistant.json'
  try {
    const cfg = JSON.parse(read(assistant))
    const fields = {
      "newTopic": "",
      "review": "audience,count,impact,summary",
      "blocked": "reason",
      "ready": "",
      "object": "plan,task",
      "start": "",
      "wait": "",
      "landed": "pr,sha,summary",
      "downstream": "roles",
      "manager": "",
      "remaining": "pulls",
      "handoffEnd": "",
      "pending": "",
      "missingUE": "",
      "missingRecord": "",
      "verify": "plan",
      "manual": "plan",
      "verified": "",
      "complete": "plan,plan",
      "closed": "count",
      "change": "",
      "void": "",
      "objection": "",
      "resume": "",
      "ueBlocked": "",
      "ueRetry": ""
    }
    if (Object.keys(cfg).sort().join() !== 'hours,messages,version' || cfg.version !== 1 ||
        Object.keys(cfg.hours).sort().join() !== 'end,start' || !['submitted','first_merge'].includes(cfg.hours.end) ||
        !['requirement_start','plan_published'].includes(cfg.hours.start) ||
        Object.keys(cfg.messages).length !== Object.keys(fields).length)
      report(assistant, 'invalid assistant settings')
    for (const [k, args] of Object.entries(fields)) {
      const v=cfg.messages[k]
      if (typeof v !== 'string' || !v.trim() || v.length>160 || /[{}\x00-\x1f<>@]|https?:/i.test(v.replace(/\{\w+\}/g,'')) ||
          [...v.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort().join(',') !== args) report(assistant,'invalid message '+k)
    }
  } catch { report(assistant,'missing or invalid assistant policy') }
  let size=0
  for (const name of ['planning','orchestrator','worker','communication','delivery']) {
    const file='prompts/'+name+'.md'
    const value=exists(file) && read(file)?.replaceAll('\r\n','\n').trim()
    if (!value || value.length>16000 || /[\x00-\x08\x0b-\x1f]|\$\{\{|<script\b|^#!|^\x60{3}(?:sh|bash|ps1|powershell|javascript|js|python)\b/im.test(value))
      report(file,'missing or invalid instruction')
    size+=value?.length||0
  }
  if(size>32000) report('prompts','too large')
  const governed = pages.filter(f => !project || !f.startsWith('docs/project/'))
  for (const file of [...governed, ...instructions]) {
    const raw = read(file)
    if (raw === undefined) { report(file, 'missing file'); continue }
    const agent = instructions.includes(file)
    const source = raw.replaceAll('\r\n', '\n')
    const meta = source.match(front)
    if (!agent && file.startsWith('docs/')) {
      let summary
      try { if (meta) summary = JSON.parse(meta[1]) } catch { /* invalid quoted scalar */ }
      if (!summary?.trim()) report(file, 'invalid description or kind')
      else if (file.endsWith('-zh.md') !== /\p{Script=Han}/u.test(summary)) report(file, 'description language')
    } else if (source.startsWith('---')) report(file, 'unexpected metadata')
    const body = source.slice(meta?.[0].length ?? 0)
    const fence = /^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm
    const blocks = body.match(fence) ?? []
    const prose = body.replace(fence, '')
    if (/^```/m.test(prose)) report(file, 'unclosed code block')
    const headings = [...prose.matchAll(/^(#{1,6}) +(.+)$/gm)]
    const levels = headings.map(m => m[1].length)
    if (!/^# \S/.test(body) || levels.filter(n => n === 1).length !== 1) report(file, 'expected a single initial H1')
    if (levels.some((n, i) => i && n > levels[i-1] + 1)) report(file, 'skipped heading level')
    if (!agent) {
      const en = path.basename(english(file))
      const switchLine = '[English](' + en + ') | [中文](' + chinese(en) + ')'
      if (body.split('\n')[1] !== '' || body.split('\n')[2] !== switchLine) report(file, 'invalid language switch')
    }
    const literals = [...prose.matchAll(/`([^`\n]+)`/g)].map(m => m[1]).sort()
    const links = []
    for (const match of prose.replace(/`[^`\n]+`/g, '').matchAll(/\[[^\]\n]*\]\(([^)\n]*)\)/g)) {
      if (/^https?:\/\//.test(match[1])) continue
      let url
      try { url = decodeURIComponent(match[1]) } catch { report(file, 'invalid link ' + match[1]); continue }
      const [part, fragment] = url.split('#')
      const target = part ? path.join(path.dirname(file), part) : file
      if (!url || /^([a-z]+:|\/)/i.test(part) || part.includes('\\') || target.startsWith('../') || !exists(target)) {
        report(file, 'broken local link ' + url)
        continue
      }
      if (!agent && pages.includes(target) && english(target) !== english(file) &&
          target.endsWith('-zh.md') !== file.endsWith('-zh.md')) report(file, 'wrong language link ' + url)
      links.push({ target, fragment })
    }
    const destinations = links.map(link => english(link.target)).sort()
    records.set(file, { levels, destinations, kind: meta?.[2], literals, blocks, links, anchors: headings.map(m => slug(m[2])) })
  }

  for (const [file, page] of records) {
    for (const { target, fragment } of page.links) {
      if (fragment && records.has(target) && !records.get(target).anchors.includes(fragment))
        report(file, 'missing heading ' + target + '#' + fragment)
    }
  }
  for (const file of originals) {
    const en = records.get(file), zh = records.get(chinese(file))
    if (!en || !zh) continue
    for (const key of ['levels', 'kind', 'literals', 'blocks', 'destinations']) {
      if (JSON.stringify(en[key]) !== JSON.stringify(zh[key])) report(file, 'translation mismatch in ' + key)
    }
  }
  for (const suffix of ['.md', '-zh.md']) {
    const start = 'docs/README' + suffix
    const reached = new Set([start])
    for (const file of reached) {
      for (const { target } of records.get(file)?.links ?? []) {
        if (governed.includes(target) && target.endsWith('-zh.md') === start.endsWith('-zh.md')) reached.add(target)
      }
    }
    for (const file of governed) {
      if (file.startsWith('docs/') && file.endsWith('-zh.md') === start.endsWith('-zh.md') && !reached.has(file))
        report(file, 'unreachable from ' + start)
    }
  }
  return errors
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = verify(file => existsSync(file) ? readFileSync(file, 'utf8') : undefined, existsSync, existsSync('settings/collaboration.json'))
  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  } else console.log('Documentation checks passed')
}
