#!/usr/bin/env node
/**
 * CDP 辅助工具:驱动 headless Chrome 完成截图、设备尺寸模拟、页面 JS 执行与 computed-style dump。
 * 用法:
 *   node scripts/cdp.mjs list                列出 targets
 *   node scripts/cdp.mjs eval "<js>"         在页面执行 JS(returnByValue)
 *   node scripts/cdp.mjs shot <out.png>      截当前 viewport
 *   node scripts/cdp.mjs size <w> <h>        设备模拟尺寸(CSS px,1x)
 *   node scripts/cdp.mjs dump <out.json> <sel1,sel2,...>
 *                                            dump 选中元素的 computed style 快照
 *   node scripts/cdp.mjs watchlog <out.txt>  Runtime.enable 后 reload 页面,收集 console/异常 3 秒
 */
import { writeFileSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const PORT = process.env.CDP_PORT || '9222'
const BASE = `http://127.0.0.1:${PORT}`

async function getPageTarget() {
  const res = await fetch(`${BASE}/json/list`)
  const targets = await res.json()
  const page = targets.find((t) => t.type === 'page')
  if (!page) throw new Error('没有可用 page target,先启动 Chrome:\n' +
    '"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9222 ' +
    '--user-data-dir=/tmp/guitar-ui-chrome --window-size=1280,900 http://localhost:5173')
  return page
}

let ws
let msgId = 0
const pending = new Map()

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}

async function connect() {
  const page = await getPageTarget()
  ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = (e) => reject(new Error(`WebSocket 连接失败: ${e.message}`))
  })
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)
    }
  }
}

async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) {
    throw new Error('页面 JS 异常: ' + JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text))
  }
  return r.result?.value
}

async function main() {
  const [, , cmd, ...args] = process.argv
  if (!cmd) { console.log('用法见脚本头部注释'); process.exit(1) }
  await connect()

  if (cmd === 'list') {
    console.log(JSON.stringify((await getPageTarget()), null, 2).slice(0, 500))
  } else if (cmd === 'eval') {
    console.log(JSON.stringify(await evalJs(args[0]), null, 2))
  } else if (cmd === 'shot') {
    const [outPath] = args
    const r = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(outPath, Buffer.from(r.data, 'base64'))
    console.log(`saved ${outPath}`)
  } else if (cmd === 'size') {
    const [w, h] = args.map(Number)
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
    console.log(`viewport ${w}x${h}`)
  } else if (cmd === 'dump') {
    const [outPath, selArg] = args
    // 不传选择器时自动 dump 全部 module-class 元素(CSS Modules hash 形如 _songMain_1nib4_261)
    const snapshot = await evalJs(`(async () => {
      const dumpEl = async (el) => {
        const cs = getComputedStyle(el)
        const props = ['display','position','width','height','minWidth','maxWidth','margin','padding','border','borderRadius','background','backgroundImage','boxShadow','color','fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','textAlign','opacity','overflow','overflowX','overflowY','transform','transition','cursor','flexDirection','alignItems','justifyContent','gap','gridTemplateColumns','zIndex']
        const out = { props: {}, pseudos: {} }
        for (const p of props) out.props[p] = cs.getPropertyValue(p)
        for (const pseudo of ['::before','::after']) {
          const pcs = getComputedStyle(el, pseudo)
          const po = {}
          for (const p of ['content','display','position','width','height','background','backgroundColor','border','borderRadius','margin','transform','opacity','inset']) po[p] = pcs.getPropertyValue(p)
          if (pcs.getPropertyValue('content') !== 'none') out.pseudos[pseudo] = po
        }
        const rect = el.getBoundingClientRect()
        out.rect = { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) }
        out.text = (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 60)
        return out
      }
      const isModuleCls = (c) => {
        if (!c.startsWith('_')) return false
        const parts = c.split('_')
        return parts.length >= 4 && /^\\d+$/.test(parts[parts.length - 1])
      }
      // key 用语义类名(去掉内容 hash),重写 CSS 后 hash 变化仍可 diff
      const result = {}
      const counts = {}
      for (const el of document.querySelectorAll('*')) {
        const cls = [...el.classList].find(isModuleCls)
        if (!cls) continue
        if (el.closest('[hidden], script, style, [aria-hidden="true"]')) continue
        const base = cls.split('_')[1]
        counts[base] = (counts[base] || 0) + 1
        const key = counts[base] > 1 ? base + '#' + counts[base] : base
        result[key] = await dumpEl(el)
      }
      return result
    })()`)
    writeFileSync(outPath, JSON.stringify(snapshot, null, 2))
    console.log(`dumped ${outPath} (${Object.keys(snapshot).length} elements)`)
  } else if (cmd === 'watchlog') {
    const [outPath] = args
    const lines = []
    await send('Runtime.enable')
    await send('Page.enable')
    await send('Log.enable')
    // 监听消息:先保留 pending 派发,再收集日志
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data)
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id)
        pending.delete(msg.id)
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)
        return
      }
      if (!msg.method) return
      if (msg.method === 'Runtime.consoleAPICalled') {
        lines.push('[console] ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '))
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        lines.push('[exception] ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text))
      }
      if (msg.method === 'Log.entryAdded') {
        lines.push('[log] ' + msg.params.entry.level + ' ' + msg.params.entry.text)
      }
    }
    await send('Page.reload', { ignoreCache: true })
    await new Promise((resolve) => setTimeout(resolve, 3500))
    writeFileSync(outPath, lines.join('\n'))
    console.log(lines.length ? `console 记录 ${lines.length} 行:\n${lines.join('\n')}` : 'console 干净(无输出)')
  } else if (cmd === 'reload') {
    await send('Page.reload', { ignoreCache: true })
    console.log('reloaded')
  } else if (cmd === 'click') {
    const [text] = args
    const r = await evalJs(`(() => {
      const els = [...document.querySelectorAll('button, [role="button"], a')]
      const el = els.find((e) => (e.textContent || '').trim().includes(${JSON.stringify(text)}))
      if (!el) return { ok: false, candidates: els.map((e) => (e.textContent||'').trim().slice(0,40)).slice(0, 30) }
      el.click()
      return { ok: true, tag: el.tagName, cls: el.className.toString().slice(0, 60) }
    })()`)
    console.log(JSON.stringify(r, null, 2))
    if (!r.ok) process.exit(2)
  } else {
    console.error(`未知命令: ${cmd}`)
    process.exit(1)
  }
  ws.close()
  process.exit(0)
}

main().catch((e) => { console.error(e.stack || e.message); process.exit(1) })
