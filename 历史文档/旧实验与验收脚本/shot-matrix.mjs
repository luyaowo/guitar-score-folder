#!/usr/bin/env node
/**
 * V2 基线截图矩阵:5 屏 × 4 档(1194x834 / 1024x768 / 834x1194 / 375x812)+ 抽屉态。
 * 用 cdp.mjs 同款 CDP 通道,但单连接顺序执行,避免逐命令往返开销。
 * 用法: node scripts/shot-matrix.mjs
 * 前置: Chrome headless 已开 9223 并载入 localhost:5173;CDP_PORT 可覆盖。
 */
import { writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = process.env.CDP_PORT || '9223'
const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, '..', 'preview')

const SIZES = [[1194, 834], [1024, 768], [834, 1194], [375, 812]]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let ws, msgId = 0
const pending = new Map()

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}
const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result?.value
}

async function connect() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`)
  const targets = await res.json()
  const page = targets.find((t) => t.type === 'page')
  ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)
    }
  }
  await send('Runtime.enable')
  await send('Page.enable')
}

async function reloadAndWait(ms = 2000) {
  await send('Page.reload', { ignoreCache: true })
  await sleep(ms)
}

const clickByText = (text) => evalJs(`(() => {
  const els = [...document.querySelectorAll('button, [role="button"], a')]
  const el = els.find((e) => (e.textContent || '').trim().includes(${JSON.stringify(text)}))
  if (!el) return false
  el.click(); return true
})()`)

const clickAria = (label) => evalJs(`(() => {
  const el = document.querySelector('[aria-label=${JSON.stringify(label)}]')
  if (!el) return false
  el.click(); return true
})()`)

const size = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(400) }
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' })
  const p = join(OUT, name)
  writeFileSync(p, Buffer.from(r.data, 'base64'))
  console.log('✓', name)
}

async function screenShotAll(prefix) {
  for (const [w, h] of SIZES) {
    await size(w, h)
    await shot(`${prefix}-${w}x${h}.png`)
  }
}

async function main() {
  await connect()
  const started = Date.now()

  // 1) 谱库(4 档)
  await reloadAndWait()
  await screenShotAll('V2-baseline-谱库')

  // 2) 歌曲页(4 档)
  await reloadAndWait(2200)
  await clickByText('愿你余生漫长')
  await sleep(1800)
  await screenShotAll('V2-baseline-歌曲页')

  // 3) 演奏设置抽屉(1194 + 375)
  await size(1194, 834)
  await clickByText('演奏设置')
  await sleep(900)
  await shot('V2-baseline-演奏设置抽屉-1194x834.png')
  await size(375, 812)
  await sleep(500)
  await shot('V2-baseline-演奏设置抽屉-375x812.png')
  await clickAria('关闭演奏设置')
  await sleep(400)

  // 4) 连续谱编辑器(4 档,含时间线数据 + AI 横幅)
  await clickByText('编辑路线')
  await sleep(2200)
  await screenShotAll('V2-baseline-连续谱编辑器')

  // 5) 演奏模式(1194 倒计时态 + 375)
  await size(1194, 834)
  await clickByText('预览演奏')
  await sleep(1200)
  await shot('V2-baseline-演奏模式-1194x834.png')
  await size(375, 812)
  await sleep(800)
  await shot('V2-baseline-演奏模式-375x812.png')

  // 6) 导入页(4 档)——reload 回谱库后点导入旧谱
  await reloadAndWait(2000)
  await clickByText('导入旧谱')
  await sleep(1600)
  await screenShotAll('V2-baseline-导入')

  console.log(`\n全部完成,用时 ${((Date.now() - started) / 1000).toFixed(0)}s`)
  process.exit(0)
}

main().catch((e) => { console.error('ERR', e.message); process.exit(1) })
