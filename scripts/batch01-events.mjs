import { appendFileSync } from 'node:fs'
import { freemem } from 'node:os'

export default class BatchEvents {
  record(test, state) {
    const row = { utc: new Date(), id: test.name.split(' ')[0], state,
      duration: test.diagnostic()?.duration, freeBytes: freemem(), runnerCpu: process.cpuUsage() }
    appendFileSync(process.env.BATCH_EVENTS, JSON.stringify(row) + '\n', { flush: true })
  }
  onTestCaseReady(test) { this.record(test, 'start') }
  onTestCaseResult(test) { this.record(test, test.result().state) }
}
