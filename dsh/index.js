import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import Schema from '@deepseek-ai/schemastery'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import * as McpClient from '@deepseek-ai/dsh-mcp-client'

export const name = 'gk-coach'
export const inject = ['skills', 'systemPrompt', 'commands', 'tools']

export const Config = Schema.object({
  pythonCommand: Schema.string().default('python'),
  dataDir: Schema.string(),
  startupTimeoutMs: Schema.number().min(1).default(30_000),
  toolCallTimeoutMs: Schema.number().min(1).default(120_000),
  failOnStartupError: Schema.boolean().default(true),
})

const PACKAGE_ROOT = fileURLToPath(new URL('../', import.meta.url)).replace(/[\\/]$/, '')
const SERVER_ENTRY = fileURLToPath(new URL('../server/main.py', import.meta.url))
const SKILLS_ROOT = fileURLToPath(new URL('../skills/', import.meta.url))
const COMMANDS_ROOT = fileURLToPath(new URL('../commands/', import.meta.url))
const SYSTEM_PROMPT = fileURLToPath(new URL('../SYSTEM.md', import.meta.url))
const COMMAND_NAME = /^[a-z][a-z0-9_-]*$/u

function parseMarkdown(path) {
  const source = readFileSync(path, 'utf8')
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source)
  if (!match) return { metadata: {}, body: source }
  const metadata = {}
  for (const line of match[1].split(/\r?\n/)) {
    const field = /^([a-zA-Z0-9_-]+):\s*(.*)$/.exec(line)
    if (!field) continue
    metadata[field[1]] = field[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return { metadata, body: source.slice(match[0].length) }
}

function replaceLiteral(source, marker, value) {
  return source.replaceAll(marker, () => value)
}

function renderTemplate(source, config) {
  const dataDirOption = config.dataDir ? `--data-dir "${config.dataDir}"` : ''
  let text = replaceLiteral(source, '${DSH_PLUGIN_ROOT}', PACKAGE_ROOT)
  text = replaceLiteral(text, '${DSH_PYTHON}', config.pythonCommand)
  return replaceLiteral(text, '${DSH_DATA_DIR_OPTION}', dataDirOption)
}

function registerSkills(ctx, config) {
  for (const entry of readdirSync(SKILLS_ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const skillDir = fileURLToPath(new URL(`../skills/${entry.name}/`, import.meta.url)).replace(/[\\/]$/, '')
    const { metadata, body } = parseMarkdown(`${skillDir}/SKILL.md`)
    const skillName = metadata.name || entry.name
    if (skillName !== entry.name || !metadata.description) {
      throw new TypeError(`Invalid gk-coach skill metadata: ${entry.name}`)
    }
    ctx.skills.register({
      name: skillName,
      description: metadata.description,
      whenToUse: metadata.whenToUse,
      invocation: { modelInvocable: true, userInvocable: true },
      provider: 'gk-coach',
      source: 'bundled',
      resourceBase: { kind: 'directory', path: skillDir },
      content: replaceLiteral(renderTemplate(body, config), '${DSH_SKILL_DIR}', skillDir),
    })
  }
}

function registerCommands(ctx, config) {
  for (const entry of readdirSync(COMMANDS_ROOT, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue
    const commandName = `gk-coach-${entry.name.slice(0, -3)}`
    if (!COMMAND_NAME.test(commandName)) throw new TypeError(`Invalid command name: ${commandName}`)
    const path = fileURLToPath(new URL(`../commands/${entry.name}`, import.meta.url))
    const { metadata, body } = parseMarkdown(path)
    const template = renderTemplate(body, config)
    ctx.commands.register({
      name: commandName,
      description: metadata.description || `运行 gk-coach ${entry.name.slice(0, -3)} 工作流`,
      input: { hint: '输入学习目标、题目范围或任务目录' },
      async handler(invocation) {
        invocation.signal.throwIfAborted()
        const text = replaceLiteral(template, '$ARGUMENTS', invocation.rawInput.trim())
        const message = createUserMessage({
          content: [{ type: 'text', text }],
          source: { kind: 'user' },
        })
        await invocation.agent.followup(message)
        return { kind: 'success', text: `已将 /${commandName} 提交到当前会话。` }
      },
    })
  }
}

function registerSystemPrompt(ctx) {
  const principles = readFileSync(SYSTEM_PROMPT, 'utf8')
  ctx.systemPrompt.section({
    name: 'gk-coach-principles',
    order: 850,
    interpolate: false,
    text: `${principles}\n\n## DeepSeek Harness 工作流\n\n遇到公考学习、题库、模考、诊断、复习、时政、知识包或备份请求时，先调用 gk-coach Skill 获取对应流程。业务工具以 mcp__gk-coach__ 为前缀，后接 Skill 中的原始工具名。涉及转换、出题、每日练习或错题任务时，调用相应的专用 Skill。\n`,
  })
}

export async function apply(ctx, config) {
  registerSystemPrompt(ctx)
  registerSkills(ctx, config)
  registerCommands(ctx, config)
  const mcp = ctx.plugin(McpClient, {
    serverName: 'gk-coach',
    transport: 'stdio',
    command: config.pythonCommand,
    args: [SERVER_ENTRY],
    cwd: PACKAGE_ROOT,
    env: {
      PYTHONUTF8: '1',
      ...(config.dataDir ? { GK_COACH_DATA_DIR: config.dataDir } : {}),
    },
    startupTimeoutMs: config.startupTimeoutMs,
    toolCallTimeoutMs: config.toolCallTimeoutMs,
    failOnStartupError: config.failOnStartupError,
  })
  await mcp.await()
  if (config.failOnStartupError && !ctx.tools.get('mcp__gk-coach__health')) {
    throw new Error('gk-coach MCP activation completed without registering the health tool')
  }
}
