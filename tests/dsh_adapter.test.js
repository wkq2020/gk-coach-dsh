import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import test from 'node:test'
import { apply, inject, name } from '../dsh/index.js'

function makeHarness({ healthAvailable = true } = {}) {
  const skills = []
  const commands = []
  const sections = []
  const plugins = []
  const ctx = {
    skills: { register: (skill) => skills.push(skill) },
    commands: { register: (command) => commands.push(command) },
    systemPrompt: { section: (section) => sections.push(section) },
    tools: { get: () => healthAvailable ? { name: 'mcp__gk-coach__health' } : undefined },
    plugin: (plugin, config) => {
      const record = { plugin, config, awaited: false }
      plugins.push(record)
      return { config, await: async () => { record.awaited = true } }
    },
  }
  return { ctx, skills, commands, sections, plugins }
}

function config(overrides = {}) {
  return {
    pythonCommand: 'python',
    startupTimeoutMs: 30_000,
    toolCallTimeoutMs: 120_000,
    failOnStartupError: true,
    ...overrides,
  }
}

test('DSH bundle mounts the shared Python MCP server from its installed path', async () => {
  const harness = makeHarness()
  await apply(harness.ctx, config({ dataDir: 'D:\\isolated\\gk-coach' }))
  assert.equal(name, 'gk-coach')
  assert.ok(inject.includes('tools'))
  assert.equal(harness.plugins.length, 1)
  assert.equal(harness.plugins[0].awaited, true)
  const mcp = harness.plugins[0].config
  assert.equal(mcp.serverName, 'gk-coach')
  assert.equal(mcp.transport, 'stdio')
  assert.equal(mcp.command, 'python')
  assert.equal(mcp.args.length, 1)
  assert.ok(isAbsolute(mcp.args[0]))
  assert.ok(mcp.args[0].endsWith('main.py'))
  assert.ok(existsSync(mcp.args[0]))
  assert.ok(isAbsolute(mcp.cwd))
  assert.equal(mcp.env.PYTHONUTF8, '1')
  assert.equal(mcp.env.GK_COACH_DATA_DIR, 'D:\\isolated\\gk-coach')
  assert.equal(mcp.startupTimeoutMs, 30_000)
  assert.equal(mcp.toolCallTimeoutMs, 120_000)
  assert.equal(mcp.failOnStartupError, true)
})

test('all five shared skills have DSH resource bases and resolved references', async () => {
  const harness = makeHarness()
  await apply(harness.ctx, config({ pythonCommand: 'python3' }))
  assert.deepEqual(harness.skills.map((skill) => skill.name).sort(), [
    'gk-coach',
    'gk-daily-practice',
    'gk-markdown-normalizer',
    'gk-model-handoff',
    'gk-question-generator',
  ])
  for (const skill of harness.skills) {
    assert.ok(skill.description.length > 0)
    assert.equal(skill.resourceBase.kind, 'directory')
    assert.ok(isAbsolute(skill.resourceBase.path))
    assert.ok(existsSync(skill.resourceBase.path))
    assert.ok(!skill.content.includes('${DSH_SKILL_DIR}'))
    assert.ok(!skill.content.includes('${DSH_PLUGIN_ROOT}'))
    assert.ok(!skill.content.includes('${DSH_PYTHON}'))
    assert.ok(!skill.content.includes('${KIMI_SKILL_DIR}'))
    if (skill.name !== 'gk-coach') assert.ok(skill.content.includes('"python3"'))
    assert.deepEqual(skill.invocation, { modelInvocable: true, userInvocable: true })
    assert.equal(skill.provider, 'gk-coach')
    assert.equal(skill.source, 'bundled')
  }
})

test('all twelve commands use legal DSH names and forward prompts to the agent', async () => {
  const harness = makeHarness()
  await apply(harness.ctx, config())
  assert.equal(harness.commands.length, 12)
  for (const command of harness.commands) {
    assert.match(command.name, /^[a-z][a-z0-9_-]*$/u)
    assert.ok(command.description.length > 0)
  }
  const command = harness.commands.find((item) => item.name === 'gk-coach-mock')
  assert.ok(command)
  const messages = []
  const result = await command.handler({
    rawInput: '  资料分析 5 题，限时 10 分钟  ',
    signal: new AbortController().signal,
    agent: { followup: async (message) => messages.push(message) },
  })
  assert.equal(result.kind, 'success')
  assert.equal(messages.length, 1)
  assert.equal(messages[0].role, 'user')
  assert.equal(messages[0].source.kind, 'user')
  const text = messages[0].content[0].text
  assert.ok(text.includes('组织模考：资料分析 5 题，限时 10 分钟'))
  assert.ok(text.includes('start_mock'))
  assert.ok(!text.includes('$ARGUMENTS'))
})

test('dashboard and handoff commands resolve configured Python, data directory and installed paths', async () => {
  const harness = makeHarness()
  const dataDir = 'D:\\isolated $&\\gk coach'
  await apply(harness.ctx, config({ pythonCommand: 'python3', dataDir }))
  for (const commandName of ['gk-coach-dashboard', 'gk-coach-generate', 'gk-coach-daily']) {
    const command = harness.commands.find((item) => item.name === commandName)
    const messages = []
    await command.handler({
      rawInput: '',
      signal: new AbortController().signal,
      agent: { followup: async (message) => messages.push(message) },
    })
    const text = messages[0].content[0].text
    assert.ok(!text.includes('${DSH_PLUGIN_ROOT}'))
    assert.ok(!text.includes('${DSH_PYTHON}'))
    assert.ok(!text.includes('${DSH_DATA_DIR_OPTION}'))
    assert.ok(text.includes('"python3"'))
    if (commandName === 'gk-coach-dashboard') {
      assert.ok(text.includes('/server/dashboard.py'))
      assert.ok(text.includes(`--data-dir "${dataDir}"`))
    } else {
      assert.ok(text.includes('/scripts/model_handoff.py'))
    }
  }
})

test('command rendering preserves dollar patterns and user-supplied template markers', async () => {
  const harness = makeHarness()
  await apply(harness.ctx, config())
  const command = harness.commands.find((item) => item.name === 'gk-coach-mock')
  const raw = "price $& tax ${DSH_PLUGIN_ROOT} and $' end"
  const messages = []
  await command.handler({
    rawInput: `  ${raw}  `,
    signal: new AbortController().signal,
    agent: { followup: async (message) => messages.push(message) },
  })
  const text = messages[0].content[0].text
  assert.ok(text.includes(`组织模考：${raw}`))
  assert.ok(text.includes('${DSH_PLUGIN_ROOT}'))
  assert.ok(!text.includes('$ARGUMENTS'))
})

test('fail-fast activation rejects a settled MCP child without its health tool', async () => {
  const harness = makeHarness({ healthAvailable: false })
  await assert.rejects(apply(harness.ctx, config()), /without registering the health tool/)
})

test('package manifest carries NOTICE and declares direct host acceptance dependencies', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.ok(manifest.files.includes('NOTICE'))
  assert.equal(manifest.devDependencies['@deepseek-ai/dsh-launch-environment'], manifest.devDependencies['@deepseek-ai/dsh'])
  assert.equal(manifest.engines.dsh, '0.2.2-rc.5 || 0.3.0-rc.2 || 0.3.0-rc.4')
})

test('cancelled commands do not enqueue duplicate work', async () => {
  const harness = makeHarness()
  await apply(harness.ctx, config())
  const command = harness.commands.find((item) => item.name === 'gk-coach-handoff')
  let called = false
  await assert.rejects(command.handler({
    rawInput: 'task',
    signal: AbortSignal.abort(),
    agent: { followup: async () => { called = true } },
  }), { name: 'AbortError' })
  assert.equal(called, false)
})

test('system guidance preserves literal resource markers and explains MCP names', async () => {
  const harness = makeHarness()
  await apply(harness.ctx, config())
  assert.equal(harness.sections.length, 1)
  assert.equal(harness.sections[0].interpolate, false)
  assert.ok(harness.sections[0].text.includes('gk-coach Skill'))
  assert.ok(harness.sections[0].text.includes('mcp__gk-coach__'))
  assert.ok(harness.sections[0].text.includes('不伪造真题'))
})
