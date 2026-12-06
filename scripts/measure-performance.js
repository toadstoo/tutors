import { gzipSync } from 'node:zlib'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { once } from 'node:events'
import { launch } from 'chrome-launcher'
import lighthouse, { desktopConfig } from 'lighthouse'
import { preview } from 'vite'

const routes = ['/', '/catalog']
const sampleCount = 3
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutors-metrics-'))
const previousDatabasePath = process.env.DATABASE_PATH
process.env.DATABASE_PATH = path.join(tempDir, 'metrics.sqlite')
const externalBaseUrl = process.env.METRICS_BASE_URL

let apiServer
let webServer
let chrome
let closeDatabase

function median(values) {
  const sorted = [...values].sort((first, second) => first - second)
  return sorted[Math.floor(sorted.length / 2)]
}

function getBundleSize() {
  const assetsDir = path.resolve('dist', 'assets')
  const files = fs.readdirSync(assetsDir)
    .filter((file) => file.endsWith('.js'))
    .map((file) => fs.readFileSync(path.join(assetsDir, file)))
  return {
    rawBytes: files.reduce((total, file) => total + file.byteLength, 0),
    gzipBytes: files.reduce((total, file) => total + gzipSync(file).byteLength, 0),
  }
}

async function closeServer(server) {
  if (!server?.listening) return
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
}

try {
  let baseUrl = externalBaseUrl
  if (!baseUrl) {
    const { app } = await import('../server/src/index.js')
    const database = await import('../server/src/db.js')
    closeDatabase = database.close

    apiServer = app.listen(0, '127.0.0.1')
    await once(apiServer, 'listening')
    const apiAddress = apiServer.address()
    webServer = await preview({
      logLevel: 'silent',
      preview: {
        host: '127.0.0.1',
        port: 0,
        proxy: {
          '/api': {
            target: `http://127.0.0.1:${apiAddress.port}`,
            changeOrigin: true,
          },
        },
      },
    })
    const webAddress = webServer.httpServer.address()
    baseUrl = `http://127.0.0.1:${webAddress.port}`
  }
  const homepage = await fetch(baseUrl)
  if (!homepage.ok) throw new Error(`Preview returned HTTP ${homepage.status}.`)
  chrome = await launch({
    chromePath: process.env.CHROME_PATH,
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage'],
  })

  const pages = []
  for (const route of routes) {
    const samples = []
    for (let run = 0; run < sampleCount; run += 1) {
      const result = await lighthouse(`${baseUrl}${route}`, {
        port: chrome.port,
        logLevel: 'error',
        output: 'json',
        onlyCategories: ['performance'],
      }, desktopConfig)
      const audits = result.lhr.audits
      samples.push({
        fcpMs: audits['first-contentful-paint'].numericValue,
        lcpMs: audits['largest-contentful-paint'].numericValue,
        performanceScore: result.lhr.categories.performance.score,
      })
    }
    pages.push({
      route,
      samples,
      medianFcpMs: median(samples.map((sample) => sample.fcpMs)),
      medianLcpMs: median(samples.map((sample) => sample.lcpMs)),
      medianPerformanceScore: median(samples.map((sample) => sample.performanceScore)),
    })
  }

  console.log(JSON.stringify({
    measuredAt: new Date().toISOString(),
    lighthouseVersion: (await import('lighthouse/package.json', { with: { type: 'json' } })).default.version,
    devicePreset: 'desktop',
    sampleCount,
    target: externalBaseUrl ? 'external-preview' : 'local-production-preview',
    bundle: getBundleSize(),
    pages,
  }, null, 2))
} catch (error) {
  console.error('Performance measurement failed:', error)
  process.exitCode = 1
} finally {
  await chrome?.kill()
  await closeServer(webServer?.httpServer)
  await closeServer(apiServer)
  closeDatabase?.()
  if (previousDatabasePath === undefined) delete process.env.DATABASE_PATH
  else process.env.DATABASE_PATH = previousDatabasePath
  fs.rmSync(tempDir, { recursive: true, force: true })
}
