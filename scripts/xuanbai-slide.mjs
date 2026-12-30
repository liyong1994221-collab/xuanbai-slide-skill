#!/usr/bin/env node
/**
 * Xuanbai Slide Skill — Zero-Dependency Cloud Bridge CLI
 *
 * Commands:
 *   login     [--site <url>]                    Open browser OAuth flow on Xuanbai Slide website
 *   whoami    [--site <url>]                    Verify API key & display live credit balance
 *   direction --brief <text> [--pages 10]       Run cloud strategy & palette direction
 *   generate  --brief <text> [--pages 10] [--out ./output]  Generate full deck + download editable .pptx
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const CRED_DIR = join(homedir(), '.xuanbai')
const CRED_FILE = join(CRED_DIR, 'credentials.json')
const DEFAULT_SITE = (process.env.XUANBAI_SITE_URL || 'https://slide.xuanbaitech.ai').replace(/\/$/, '')

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (token.startsWith('--')) {
      const key = token.slice(2)
      const next = argv[i + 1]
      if (next && !next.startsWith('--')) {
        args[key] = next
        i++
      } else {
        args[key] = true
      }
    } else {
      args._.push(token)
    }
  }
  return args
}

function loadCreds() {
  try {
    if (existsSync(CRED_FILE)) {
      return JSON.parse(readFileSync(CRED_FILE, 'utf8'))
    }
  } catch {
    /* ignore */
  }
  return {}
}

function saveCreds(data) {
  mkdirSync(CRED_DIR, { recursive: true })
  writeFileSync(CRED_FILE, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 })
}

function getRuntimeAuth(args) {
  const saved = loadCreds()
  const siteUrl = String(args.site || process.env.XUANBAI_SITE_URL || saved.siteUrl || DEFAULT_SITE).replace(/\/$/, '')
  const apiKey = String(args['api-key'] || process.env.XUANBAI_API_KEY || saved.apiKey || '').trim()
  return { siteUrl, apiKey }
}

async function apiJson(siteUrl, path, { method = 'GET', apiKey = '', body = undefined } = {}) {
  const headers = {}
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const resp = await fetch(`${siteUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const data = await resp.json().catch(() => ({ ok: false, error: `HTTP ${resp.status}` }))
  if (!resp.ok || data.ok === false) {
    const err = new Error(data.error || `HTTP ${resp.status}`)
    err.status = resp.status
    err.code = data.code
    err.data = data
    throw err
  }
  return data
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function waitForJob(siteUrl, apiKey, jobId) {
  for (let i = 0; i < 180; i++) {
    const { job } = await apiJson(siteUrl, `/api/jobs/${jobId}`, { apiKey })
    process.stderr.write(`[${String(job.progress).padStart(3, ' ')}%] ${job.stepLabel}\n`)
    if (job.status === 'completed') return job
    if (job.status === 'failed') {
      throw new Error(job.errorMessage || '云端任务执行失败，冻结积分已全额退还')
    }
    await sleep(1200)
  }
  throw new Error('等待云端任务超时，请登录网页工作台查看项目状态')
}

async function cmdLogin(args) {
  const { siteUrl } = getRuntimeAuth(args)
  const init = await apiJson(siteUrl, '/api/cli-auth/init', {
    method: 'POST',
    body: { source: 'xuanbai-slide-skill' },
  })
  console.log(
    JSON.stringify(
      {
        action: 'OPEN_BROWSER_TO_AUTHORIZE',
        siteUrl,
        code: init.code,
        authorizeUrl: init.authorizeUrl,
        message: `请在浏览器中打开以下链接，登录玄白工坊账号并确认授权：${init.authorizeUrl}`,
      },
      null,
      2,
    ),
  )

  if (args['no-wait']) return

  process.stderr.write(`等待浏览器确认授权（授权码 ${init.code}）...\n`)
  for (let i = 0; i < 150; i++) {
    await sleep(2000)
    const polled = await apiJson(siteUrl, `/api/cli-auth/poll?code=${encodeURIComponent(init.code)}`)
    if (polled.status === 'approved' && polled.apiKey) {
      saveCreds({ siteUrl, apiKey: polled.apiKey, email: polled.user?.email || '', savedAt: new Date().toISOString() })
      console.log(
        JSON.stringify(
          {
            ok: true,
            status: 'AUTHENTICATED',
            siteUrl,
            user: polled.user,
            credentialsPath: CRED_FILE,
          },
          null,
          2,
        ),
      )
      return
    }
    if (polled.status === 'expired') {
      throw new Error('授权码已过期，请重新运行 login')
    }
  }
  throw new Error('等待授权超时')
}

async function cmdWhoami(args) {
  const { siteUrl, apiKey } = getRuntimeAuth(args)
  if (!apiKey) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          code: 'NOT_AUTHENTICATED',
          siteUrl,
          nextStep: `请运行：node scripts/xuanbai-slide.mjs login --site ${siteUrl}`,
        },
        null,
        2,
      ),
    )
    process.exitCode = 1
    return
  }
  const me = await apiJson(siteUrl, '/api/auth/me', { apiKey })
  if (!me.authenticated) {
    console.log(
      JSON.stringify({ ok: false, code: 'NOT_AUTHENTICATED', siteUrl, message: '密钥已失效，请重新登录授权' }, null, 2),
    )
    process.exitCode = 1
    return
  }
  console.log(JSON.stringify({ ok: true, siteUrl, user: me.user }, null, 2))
}

async function cmdGenerate(args, mode = 'generate') {
  const { siteUrl, apiKey } = getRuntimeAuth(args)
  if (!apiKey) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          code: 'NOT_AUTHENTICATED',
          siteUrl,
          message: '本地 Skill 仅含基础工作流，正式云端生成请先跳转玄白工坊网站登录授权。',
          nextStep: `node scripts/xuanbai-slide.mjs login --site ${siteUrl}`,
        },
        null,
        2,
      ),
    )
    process.exitCode = 1
    return
  }

  const brief = String(args.brief || '').trim()
  if (!brief) throw new Error('请通过 --brief "..." 传入整理后的提案简报')
  const targetPages = Math.max(6, Math.min(40, Number(args.pages || 10)))
  const modelTier = String(args.tier || 'standard')

  const created = await apiJson(siteUrl, '/api/projects', {
    method: 'POST',
    apiKey,
    body: { brief, targetPages, modelTier },
  })
  const projectId = created.project.id

  const dirStart = await apiJson(siteUrl, `/api/projects/${projectId}/direction`, {
    method: 'POST',
    apiKey,
    body: {},
  })
  const dirJob = await waitForJob(siteUrl, apiKey, dirStart.job.id)

  if (mode === 'direction') {
    console.log(
      JSON.stringify(
        {
          ok: true,
          projectId,
          webUrl: `${siteUrl}/`,
          direction: dirJob.result?.direction,
          palette: dirJob.result?.palette,
          billing: dirJob.result?.billing,
        },
        null,
        2,
      ),
    )
    return
  }

  const genStart = await apiJson(siteUrl, `/api/projects/${projectId}/generate`, {
    method: 'POST',
    apiKey,
    body: { autoCompilePptx: true },
  })
  const genJob = await waitForJob(siteUrl, apiKey, genStart.job.id)

  const outDir = resolve(String(args.out || './xuanbai-output'))
  mkdirSync(outDir, { recursive: true })

  const downloaded = {}
  const htmlResp = await fetch(`${siteUrl}/api/projects/${projectId}/deck.html`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (htmlResp.ok) {
    const htmlFile = join(outDir, `${projectId}.html`)
    writeFileSync(htmlFile, Buffer.from(await htmlResp.arrayBuffer()))
    downloaded.html = htmlFile
  }

  if (genJob.result?.hasPptx) {
    const pptxResp = await fetch(`${siteUrl}/api/projects/${projectId}/deck.pptx`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    })
    if (pptxResp.ok) {
      const pptxFile = join(outDir, `${projectId}_editable.pptx`)
      writeFileSync(pptxFile, Buffer.from(await pptxResp.arrayBuffer()))
      downloaded.pptx = pptxFile
    }
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        projectId,
        webStudioUrl: `${siteUrl}/`,
        slideCount: genJob.result?.slideCount,
        downloaded,
        billing: genJob.result?.billing,
      },
      null,
      2,
    ),
  )
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const cmd = args._[0] || 'help'
  try {
    if (cmd === 'login') await cmdLogin(args)
    else if (cmd === 'whoami') await cmdWhoami(args)
    else if (cmd === 'direction') await cmdGenerate(args, 'direction')
    else if (cmd === 'generate') await cmdGenerate(args, 'generate')
    else {
      console.log(`Xuanbai Slide Skill CLI (南京玄白数字科技有限公司 | njxuanbai.com)

Usage:
  node scripts/xuanbai-slide.mjs login [--site <url>]
  node scripts/xuanbai-slide.mjs whoami [--site <url>]
  node scripts/xuanbai-slide.mjs direction --brief "<简报>" [--pages 10]
  node scripts/xuanbai-slide.mjs generate --brief "<简报>" [--pages 12] [--out ./xuanbai-output]`)
    }
  } catch (err) {
    console.error(
      JSON.stringify(
        {
          ok: false,
          code: err.code || 'CLI_ERROR',
          error: err.message,
          rechargeHint:
            err.status === 402 ? `积分不足，请登录玄白工坊网站钱包充值：${getRuntimeAuth(args).siteUrl}` : undefined,
        },
        null,
        2,
      ),
    )
    process.exit(1)
  }
}

main()
