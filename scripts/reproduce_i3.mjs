import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const root = fileURLToPath(new URL('../', import.meta.url))
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const archive = join(root, 'dist', `dsh-gk-coach-${manifest.version}.tgz`)
const temporary = mkdtempSync(join(tmpdir(), 'gk-coach-i3-'))
const home = join(temporary, 'home')
const dataDir = join(temporary, 'data')
const profile = 'i3-reproduction'
const env = {
  ...process.env,
  DSH_HOME: home,
  DSH_TELEMETRY_DISABLED: '1',
  GK_COACH_DATA_DIR: dataDir,
  PATH: `${join(root, 'node_modules', '.bin')}${delimiter}${process.env.PATH || ''}`,
}
let running
let database
let succeeded = false

function execute(executable, args) {
  const result = spawnSync(executable, args, { cwd: root, env, stdio: 'inherit', timeout: 180_000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`命令失败：${args.join(' ')}`)
}

async function call(ctx, name, args = {}) {
  return ctx.tools.execute({
    calls: [{ type: 'tool-call', id: `i3-${Date.now()}`, name: `mcp__gk-coach__${name}`, arguments: JSON.stringify(args) }],
    signal: new AbortController().signal,
  })
}

try {
  execute(process.execPath, [join(root, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js'), 'plugin', '--profile', profile, 'add', archive])
  writeFileSync(join(home, 'profiles', profile, 'cordis.patch.yml'), `- id: gk-coach\n  config: ${JSON.stringify({
    pythonCommand: 'python',
    dataDir,
    startupTimeoutMs: 30_000,
    toolCallTimeoutMs: 100,
    failOnStartupError: true,
  })}\n`, 'utf8')
  process.env.DSH_HOME = home
  process.env.DSH_TELEMETRY_DISABLED = '1'
  const { createLaunchEnvironmentSnapshot } = await import('@deepseek-ai/dsh-launch-environment')
  const { runProfile } = await import('@deepseek-ai/dsh/profile-boot')
  const environment = createLaunchEnvironmentSnapshot([{
    source: 'process',
    values: Object.fromEntries(Object.entries(env).filter((entry) => typeof entry[1] === 'string')),
  }])
  execute('python', [
    '-c',
    'import sys; from pathlib import Path; sys.path.insert(0, sys.argv[1]); from gk_coach.service import Service; Service(Path(sys.argv[2]))',
    join(root, 'server'),
    dataDir,
  ])
  running = await runProfile({ environment, profile, patchFiles: [], args: [] })
  database = new DatabaseSync(join(dataDir, 'learning.db'))
  database.exec('BEGIN IMMEDIATE')
  let locked = true
  const release = () => {
    if (locked) {
      database.exec('ROLLBACK')
      locked = false
    }
  }
  const timer = setTimeout(release, 700)
  let outcome
  let thrown
  const startedAt = Date.now()
  try {
    const batch = await call(running.ctx, 'configure_profile', { target_year: 2028 })
    outcome = batch.results[0]?.result
  } catch (error) {
    thrown = error
  }
  const elapsedMs = Date.now() - startedAt
  clearTimeout(timer)
  release()
  let storedYear
  const deadline = Date.now() + 3_000
  while (Date.now() < deadline) {
    const row = database.prepare('SELECT target_year FROM profile WHERE id = 1').get()
    storedYear = row?.target_year
    if (storedYear === 2028) break
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  assert.ok(thrown || outcome?.isError, 'DSH 调用未超时或失败，无法构成 I3 证据')
  assert.equal(storedYear, 2028, '释放锁后未观察到超时请求的写入')
  console.log(JSON.stringify({
    i3_reproduced: true,
    elapsed_ms: elapsedMs,
    caller_error: outcome?.error?.info?.code || thrown?.name || outcome?.error?.message,
    committed_after_error: true,
    target_year: storedYear,
  }))
  succeeded = true
} finally {
  if (database) {
    try { database.exec('ROLLBACK') } catch {}
    database.close()
  }
  if (running) await running.shutdown.shutdown(0)
  if (succeeded) rmSync(temporary, { recursive: true, force: true })
  else console.error(`I3 隔离目录已保留供排查：${temporary}`)
}
