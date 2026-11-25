import { reactiveBind } from '@/util/Index'
import { forkTerminalRequest } from '@/util/ForkTerminalRequest'
import type { HelloAnswer } from '../shared'
import { HelloT } from './lang'

// Module-local singleton (AGENTS.md): owns the fork request, so a pending answer survives page changes.
class HelloController {
  busy = false
  answer: HelloAnswer | null = null
  error = ''

  async greet(name: string) {
    if (this.busy) return
    this.busy = true
    this.error = ''
    try {
      const response = await forkTerminalRequest(
        'app-fork:ibfi-hello-flyenv',
        ['hello', name],
        HelloT('timeout'),
        30_000
      )
      if (response?.code !== 0) throw new Error(response?.msg || HelloT('forkFailed'))
      this.answer = response.data as HelloAnswer
    } catch (error) {
      this.answer = null
      this.error = error instanceof Error ? error.message : String(error)
    } finally {
      this.busy = false
    }
  }
}

export const HelloManager = reactiveBind(new HelloController())
