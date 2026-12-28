#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CAPTURE_URL="${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
CAPTURE_DIR="${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence directory}"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node --input-type=module - "$CAPTURE_URL" "$CAPTURE_DIR" <<'NODE'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [url, outputDir] = process.argv.slice(2)
const parsed = new URL(url)
if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('CAPTURE_URL must use HTTP or HTTPS.')
const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const { readFile } = await import('node:fs/promises')
const config = JSON.parse(await readFile(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
if (process.platform === 'linux' && !process.env.DISPLAY) {
  const { readFile } = await import('node:fs/promises')
  process.env.DISPLAY = ':' + (await readFile(join(runtime, 'display'), 'utf8')).trim()
}
mkdirSync(resolve(outputDir), { recursive: true })
let browser
let exitCode = 0
try {
  try {
    browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 })
  } catch (error) {
    console.error(`Browser infrastructure failure: ${error.message}`)
    process.exitCode = 75
    throw error
  }

  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
    const pageErrors = []
    const failedAssets = []
    page.on('pageerror', error => pageErrors.push(error.message))
    page.on('response', response => {
      try {
        const responseUrl = new URL(response.url())
        if (responseUrl.origin === parsed.origin && response.status() >= 400 && !responseUrl.pathname.endsWith('/favicon.ico')) {
          failedAssets.push(`HTTP ${response.status()} ${responseUrl.pathname}`)
        }
      } catch {}
    })

    let response
    try {
      response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
    } catch (error) {
      console.error(`Temporary navigation/browser failure (${name}): ${error.message}`)
      process.exitCode = 75
      await page.close().catch(() => {})
      throw error
    }
    if (!response?.ok()) {
      const status = response?.status() ?? 0
      const temporary = !status || [408, 429, 500, 502, 503, 504].includes(status)
      console.error(`Preview returned HTTP ${status || 'no response'} (${name}).`)
      process.exitCode = temporary ? 75 : 1
      await page.close().catch(() => {})
      throw new Error(`Preview response failed: ${status || 'no response'}`)
    }

    try {
      await page.locator('#game').waitFor({ state: 'visible', timeout: 15000 })
      await page.waitForFunction(() => {
        const canvas = document.querySelector('#game')
        if (!(canvas instanceof HTMLCanvasElement) || canvas.width < 1 || canvas.height < 1) return false
        const context = canvas.getContext('2d')
        if (!context) return false
        const pixel = context.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data
        return pixel[3] > 0
      }, null, { timeout: 15000 })
      await page.evaluate(() => document.fonts.ready)
    } catch (error) {
      console.error(`Rendered-content check failed (${name}): ${error.message}`)
      process.exitCode = 1
      await page.close().catch(() => {})
      throw error
    }
    if (pageErrors.length || failedAssets.length) {
      console.error(`App rendering defects (${name}): ${[...pageErrors, ...failedAssets].join('; ')}`)
      process.exitCode = 1
      await page.close().catch(() => {})
      throw new Error('Page reported JavaScript or same-origin asset errors.')
    }

    await page.screenshot({ path: join(resolve(outputDir), `final-${name}.png`), fullPage: false, timeout: 30000 })
    console.log(`Captured ${name} (${width}x${height}) from ${url}`)
    await page.close()
  }
} catch (error) {
  if (!process.exitCode) {
    console.error(error)
    process.exitCode = 1
  }
} finally {
  if (browser) {
    try { await browser.close() }
    catch (error) {
      console.error(`Browser close failed: ${error.message}`)
      process.exitCode ||= 75
    }
  }
}
NODE
