import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const hostManifest = JSON.parse(readFileSync(new URL('../node_modules/@deepseek-ai/dsh/package.json', import.meta.url), 'utf8'))
const archive = join(root, 'dist', `dsh-gk-coach-${manifest.version}.tgz`)
const dshEntry = join(root, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js')
const hostScript = join(root, 'scripts', 'dsh_host_acceptance.mjs')
const temporary = mkdtempSync(join(tmpdir(), 'gk-coach-dsh-acceptance-'))
const env = {
  ...process.env,
  DSH_HOME: join(temporary, 'home'),
  DSH_TELEMETRY_DISABLED: '1',
  GK_COACH_DATA_DIR: join(temporary, 'data'),
  GK_COACH_ACCEPTANCE_STATE: join(temporary, 'state.json'),
  GK_COACH_EXAMPLE_PACK: join(root, 'examples', 'public-pack'),
  GK_COACH_DSH_PROFILE: 'acceptance',
  GK_COACH_EXPECT_PYTHON: 'python',
  GK_COACH_DSH_EXPECTED_HOST: hostManifest.version,
  PATH: `${join(root, 'node_modules', '.bin')}${delimiter}${process.env.PATH || ''}`,
}
let succeeded = false

function execute(executable, args, overrides = {}) {
  const result = spawnSync(executable, args, {
    cwd: root,
    env: { ...env, ...overrides },
    stdio: 'inherit',
    timeout: 180_000,
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`验收命令失败（${result.status ?? 'timeout'}）：${args.join(' ')}`)
}

function run(args, overrides = {}) {
  execute(process.execPath, args, overrides)
}

function verifyArchive() {
  const expected = readFileSync(`${archive}.sha256`, 'utf8').trim().split(/\s+/)[0]
  const actual = createHash('sha256').update(readFileSync(archive)).digest('hex')
  assert.equal(actual, expected, 'tarball SHA-256 与校验文件不一致')
  execute('python', [join(root, 'scripts', 'verify_package.py'), archive])
  return actual
}

try {
  const sha256 = verifyArchive()
  run([dshEntry, 'plugin', '--profile', 'acceptance', 'add', archive])
  run([dshEntry, 'plugin', '--profile', 'acceptance', 'list', 'dsh-gk-coach', '--depth=0'])
  const profilePatch = join(env.DSH_HOME, 'profiles', 'acceptance', 'cordis.patch.yml')
  const pluginConfig = {
    pythonCommand: env.GK_COACH_EXPECT_PYTHON,
    dataDir: env.GK_COACH_DATA_DIR,
    startupTimeoutMs: 30_000,
    toolCallTimeoutMs: 120_000,
    failOnStartupError: true,
  }
  writeFileSync(profilePatch, `- id: gk-coach\n  config: ${JSON.stringify(pluginConfig)}\n`, 'utf8')
  run([hostScript])
  run([hostScript], { GK_COACH_ACCEPTANCE_MODE: 'verify' })
  succeeded = true
  console.log(JSON.stringify({ dsh: hostManifest.version, archive, sha256, package: 'ok', install: 'ok', restart: 'ok' }))
} finally {
  if (succeeded) rmSync(temporary, { recursive: true, force: true })
  else console.error(`隔离验收目录已保留供排查：${temporary}`)
}
