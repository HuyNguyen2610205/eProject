import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export default async function globalTeardown(): Promise<void> {
  if (process.env.CI === 'true') {
    console.log('[E2E Teardown] CI=true -> Method A disposable containers active; skipping local DB cleanup.')
    return
  }

  const envName = (
    process.env.ASPNETCORE_ENVIRONMENT ||
    process.env.DOTNET_ENVIRONMENT ||
    'Development'
  ).trim()

  if (envName.toLowerCase() !== 'development' && envName.toLowerCase() !== 'testing') {
    throw new Error(
      `[F-04 GUARD] Refusing local E2E teardown cleanup in environment '${envName}'. Only Development or Testing is allowed.`
    )
  }

  if ((process.env.E2E_CLEANUP_ENABLED || '').toLowerCase() !== 'true') {
    console.log(
      '[E2E Teardown] E2E_CLEANUP_ENABLED is not true; skipping local DB cleanup for this run.'
    )
    return
  }

  const runId = process.env.E2E_TEST_RUN_ID || ''
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(runId)) {
    throw new Error(
      `[F-04 GUARD] Invalid or missing E2E_TEST_RUN_ID ('${runId}'). Aborting teardown cleanup.`
    )
  }

  const scriptPath = path.resolve(__dirname, '../../database/scripts/cleanup-e2e-data.ps1')
  const shellExe = process.platform === 'win32' ? 'powershell' : 'pwsh'
  const args = [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    scriptPath,
    '-TestRunId',
    runId,
    '-Environment',
    envName,
    '-CleanupEnabled',
  ]

  const output = execFileSync(shellExe, args, {
    encoding: 'utf8',
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  if (output.trim().length > 0) {
    console.log(output.trim())
  }
}
