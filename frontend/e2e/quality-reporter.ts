import type { Reporter, FullResult, Suite } from '@playwright/test/reporter'
import { mkdirSync, writeFileSync } from 'node:fs'

export default class QualityReporter implements Reporter {
  private suite?: Suite
  onBegin(_config: unknown, suite: Suite) { this.suite = suite }
  async onEnd(result: FullResult) {
    const tests = this.suite?.allTests() ?? []
    const outcomes = tests.map(test => ({
      title: test.titlePath().join(' > '), outcome: test.outcome(),
      seconds: test.results.reduce((sum, item) => sum + item.duration, 0) / 1000,
    }))
    const incomplete = outcomes.filter(test => test.outcome === 'skipped' || test.outcome === 'flaky')
    const rejected = process.env.E2E_STRICT === 'true' && (!tests.length || incomplete.length > 0)
    mkdirSync('test-results', { recursive: true })
    writeFileSync('test-results/quality-summary.json', JSON.stringify({
      runId: process.env.E2E_TEST_RUN_ID, suite: process.env.E2E_SUITE || 'default', status: rejected ? 'failed' : result.status, tests: outcomes,
    }, null, 2))
    if (rejected) {
      console.error(`E2E quality gate: ${incomplete.length} skipped/flaky tests; ${tests.length} selected tests.`)
      return { status: 'failed' as const }
    }
  }
}
