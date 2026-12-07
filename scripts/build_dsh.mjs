import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const output = fileURLToPath(new URL('../dist/', import.meta.url))
const npmCli = process.env.npm_execpath
if (!npmCli) throw new Error('请使用 npm run build 构建 DSH 插件包')
mkdirSync(output, { recursive: true })
const result = spawnSync(process.execPath, [npmCli, 'pack', '--pack-destination', output], {
  cwd: root,
  env: process.env,
  stdio: 'inherit',
})
if (result.error) throw result.error
if (result.status !== 0) process.exit(result.status ?? 1)
const archive = `${output}dsh-gk-coach-${manifest.version}.tgz`
const digest = createHash('sha256').update(readFileSync(archive)).digest('hex')
writeFileSync(`${archive}.sha256`, `${digest}  dsh-gk-coach-${manifest.version}.tgz\n`)
console.log(JSON.stringify({ archive, sha256: digest }))
