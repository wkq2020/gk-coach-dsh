import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createLaunchEnvironmentSnapshot } from '@deepseek-ai/dsh-launch-environment'
import { runProfile } from '@deepseek-ai/dsh/profile-boot'

const profile = process.env.GK_COACH_DSH_PROFILE || 'acceptance'
const mode = process.env.GK_COACH_ACCEPTANCE_MODE || 'write'
const statePath = process.env.GK_COACH_ACCEPTANCE_STATE
const examplePack = process.env.GK_COACH_EXAMPLE_PACK
const dataDir = process.env.GK_COACH_DATA_DIR
const expectedPython = process.env.GK_COACH_EXPECT_PYTHON || 'python'
if (!statePath || !examplePack || !dataDir) {
  throw new Error('需要 GK_COACH_ACCEPTANCE_STATE、GK_COACH_EXAMPLE_PACK 和 GK_COACH_DATA_DIR')
}
const environment = createLaunchEnvironmentSnapshot([{
  source: 'process',
  values: Object.fromEntries(Object.entries(process.env).filter((entry) => typeof entry[1] === 'string')),
}])
let sequence = 0

function canonicalPath(path) {
  return realpathSync.native(resolve(path))
}

async function call(ctx, name, args = {}) {
  const callId = `gk-coach-acceptance-${++sequence}`
  const batch = await ctx.tools.execute({
    calls: [{ type: 'tool-call', id: callId, name: `mcp__gk-coach__${name}`, arguments: JSON.stringify(args) }],
    signal: new AbortController().signal,
  })
  const result = batch.results[0]?.result
  if (!result || result.isError) {
    throw new Error(`${name} failed: ${JSON.stringify(result)}`)
  }
  const payload = result.value?.structuredContent
  if (!payload) throw new Error(`${name} returned no structuredContent`)
  return payload
}

async function completeDailyTask(ctx, task) {
  const skill = await ctx.skills.get('gk-daily-practice')
  const match = /"([^"]+model_handoff\.py)" complete/.exec(skill.content)
  assert.ok(match, 'installed daily practice skill did not resolve model_handoff.py')
  assert.equal(canonicalPath(task.handoff_script), canonicalPath(match[1]))
  const instructions = readFileSync(resolve(task.task_dir, 'TASK.md'), 'utf8')
  assert.ok(instructions.includes(task.handoff_script))
  assert.ok(instructions.includes(task.handoff_command))
  const result = spawnSync(expectedPython, [match[1], 'complete', '--task-dir', task.task_dir], {
    encoding: 'utf8',
    env: { ...process.env, GK_COACH_DATA_DIR: dataDir, PYTHONUTF8: '1' },
    timeout: 120_000,
  })
  if (result.error) throw result.error
  assert.equal(result.status, 0, result.stderr || result.stdout)
  return JSON.parse(result.stdout)
}

async function waitForTools(ctx) {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    const tools = ctx.tools.schemas().filter((tool) => tool.name.startsWith('mcp__gk-coach__'))
    if (tools.length === 43) return tools
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('DSH did not register all 43 gk-coach tools within 30 seconds')
}

async function inspectAdapter(ctx) {
  const tools = await waitForTools(ctx)
  const skills = await ctx.skills.list({})
  const names = skills.map((skill) => skill.name)
  for (const name of ['gk-coach', 'gk-daily-practice', 'gk-markdown-normalizer', 'gk-model-handoff', 'gk-question-generator']) {
    assert.ok(names.includes(name), `missing skill ${name}`)
  }
  const skill = await ctx.skills.get('gk-coach')
  assert.ok(skill.content.includes('mcp') || skill.content.includes('MCP'))
  assert.ok(!skill.content.includes('${DSH_SKILL_DIR}'))
  assert.ok(!skill.content.includes('${DSH_PLUGIN_ROOT}'))
  const handoffSkill = await ctx.skills.get('gk-model-handoff')
  assert.ok(!handoffSkill.content.includes('${DSH_PYTHON}'))
  assert.ok(handoffSkill.content.includes(`"${expectedPython}"`))
  const assembly = await ctx.systemPrompt.assemble({})
  const prompt = assembly.sections.map((section) => section.text).join('\n')
  assert.ok(prompt.includes('不伪造真题'))
  assert.ok(prompt.includes('mcp__gk-coach__'))
  const handle = await ctx.agents.create({
    sessionId: `gk-coach-acceptance-${randomUUID()}`,
    meta: { cwd: process.cwd() },
  })
  try {
    const commands = ctx.commands.list(handle.agent).filter((command) => command.name.startsWith('gk-coach-'))
    assert.equal(commands.length, 12)
    assert.ok(commands.every((command) => /^[a-z][a-z0-9_-]*$/u.test(command.name)))
    const dashboard = ctx.commands.find(handle.agent, 'gk-coach-dashboard')
    assert.ok(dashboard)
    const forwarded = []
    await dashboard.handler({
      rawInput: '',
      signal: new AbortController().signal,
      agent: { followup: (message) => forwarded.push(message) },
    })
    const text = forwarded[0].content[0].text
    assert.ok(text.includes(`"${expectedPython}"`))
    assert.ok(text.includes(`--data-dir "${dataDir}"`))
    assert.ok(!text.includes('${DSH_DATA_DIR_OPTION}'))
  } finally {
    await handle.dispose()
  }
  return tools.length
}

async function writeFlow(ctx) {
  const health = await call(ctx, 'health')
  assert.equal(health.ok, true)
  assert.equal(health.schema_version, 8)
  assert.equal(health.plugin_version, '0.25.0')
  assert.equal(canonicalPath(health.data_dir), canonicalPath(dataDir))
  const profileResult = await call(ctx, 'configure_profile', { exam_type: 'national', target_year: 2027, daily_minutes: 90 })
  assert.equal(profileResult.profile.target_year, 2027)
  const preview = await call(ctx, 'preview_knowledge_pack_import', { path: examplePack })
  assert.equal(preview.counts.new, 3)
  const imported = await call(ctx, 'import_knowledge_pack', { path: examplePack, preview_token: preview.preview_token, confirmed: true })
  assert.equal(imported.results.questions, 2)
  const started = await call(ctx, 'start_mock', { count: 2, time_limit_seconds: 900, taxonomy_id: 'xingce.data.growth' })
  assert.equal(started.actual_count, 2)
  assert.ok(started.items.every((item) => !('answers' in item) && !('reference_answer' in item)))
  for (const item of started.items) {
    await call(ctx, 'submit_answer', { mock_id: started.mock_id, question_id: item.id, answer: ['A'], duration_seconds: 30, confidence: 4 })
  }
  const finished = await call(ctx, 'finish_mock', { mock_id: started.mock_id })
  assert.equal(finished.score, 100)
  const progress = await call(ctx, 'get_progress')
  assert.equal(progress.finished_mocks, 1)
  const generation = await call(ctx, 'create_question_generation_task', {
    content: '2023年某指标为100。\n2024年该指标为120。',
    mode: 'data_analysis',
    question_count: 1,
    difficulty: 'hard',
    source_name: 'DSH 原创验收资料',
    usage_note: '原创隔离验收',
    confirmed: true,
  })
  assert.equal(generation.model_provider, 'user_managed_agent_session')
  assert.equal(generation.difficulty, 'hard')
  assert.equal(generation.backend_model_api_calls, 0)
  const daily = await call(ctx, 'create_daily_practice_task', {
    practice_type: 'main_idea', minutes: 10, difficulty: 'hard', topic: '主旨概括', confirmed: true,
  })
  assert.equal(daily.kind, 'daily_practice')
  assert.equal(daily.practice_type, 'main_idea')
  assert.equal(daily.difficulty, 'hard')
  assert.equal(daily.recent_activity_count, 0)
  assert.equal(daily.interaction_mode, 'one_activity_then_wait')
  const activityLabel = 'DSH 隔离验收：主旨概括'
  writeFileSync(resolve(daily.task_dir, 'result.md'), [
    '## 练习类型', '阅读理解与主旨把握 / 困难（hard）', '',
    '## 已完成活动', '完成一段模拟材料的主旨概括。', '',
    '## 用户原始作答', '隔离验收原始作答，不进入活动索引。', '',
    '## 反馈与证据', '依据模拟材料核对观点与细节。', '',
    '## 后续建议', '按需复习，不自动排期。',
  ].join('\n'), 'utf8')
  writeFileSync(resolve(daily.task_dir, 'activities.json'), JSON.stringify({ activities: [{
    activity_id: 'a1', label: activityLabel, prompt: '模拟材料：作者先介绍他人观点，再转折说明自己的立场。',
    focus: '区分观点与主旨', source_ref: '', source_date: '',
  }] }, null, 2), 'utf8')
  const completedDaily = await completeDailyTask(ctx, daily)
  assert.equal(completedDaily.activity_indexed, true)
  assert.equal(completedDaily.activity_count, 1)
  const history = await call(ctx, 'list_daily_practice_history', { practice_type: 'main_idea', difficulty: 'hard' })
  assert.equal(history.total, 1)
  assert.equal(history.activities[0].label, activityLabel)
  assert.equal(history.raw_answers_included, false)
  await completeDailyTask(ctx, daily)
  assert.equal((await call(ctx, 'list_daily_practice_history', { practice_type: 'main_idea', difficulty: 'hard' })).total, 1)
  const nextDaily = await call(ctx, 'create_daily_practice_task', {
    practice_type: 'main_idea', minutes: 5, difficulty: 'hard', topic: '主旨概括', confirmed: true,
  })
  assert.equal(nextDaily.recent_activity_count, 1)
  const nextSource = readFileSync(resolve(nextDaily.task_dir, 'chunks', '001.md'), 'utf8')
  assert.ok(nextSource.includes(activityLabel))
  assert.ok(!nextSource.includes('隔离验收原始作答'))
  writeFileSync(statePath, JSON.stringify({ mock_id: started.mock_id, activity_label: activityLabel }), 'utf8')
  return { mode, tools: await inspectAdapter(ctx), score: finished.score, schema: health.schema_version }
}

async function verifyFlow(ctx) {
  const state = JSON.parse(readFileSync(statePath, 'utf8'))
  const restored = await call(ctx, 'get_mock', { mock_id: state.mock_id, include_answers: true })
  assert.equal(restored.score, 100)
  const profileResult = await call(ctx, 'get_profile')
  assert.equal(profileResult.profile.target_year, 2027)
  const progress = await call(ctx, 'get_progress')
  assert.equal(progress.finished_mocks, 1)
  const history = await call(ctx, 'list_daily_practice_history', { practice_type: 'main_idea', difficulty: 'hard' })
  assert.equal(history.total, 1)
  assert.equal(history.activities[0].label, state.activity_label)
  const health = await call(ctx, 'health')
  assert.equal(canonicalPath(health.data_dir), canonicalPath(dataDir))
  return { mode, tools: await inspectAdapter(ctx), restarted: true, score: restored.score }
}

let running
try {
  running = await runProfile({ environment, profile, patchFiles: [], args: [] })
  const result = mode === 'verify' ? await verifyFlow(running.ctx) : await writeFlow(running.ctx)
  console.log(JSON.stringify({ dsh_host_acceptance: 'ok', ...result }))
} finally {
  if (running) await running.shutdown.shutdown(0)
}
