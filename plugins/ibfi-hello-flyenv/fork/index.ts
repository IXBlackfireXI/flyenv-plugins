import { Base } from '@fork/module/Base'
import { ForkPromise } from '@shared/ForkPromise'
import type { HelloAnswer } from '../shared'
import { HelloT } from './lang'

class HelloFlyEnv extends Base {
  constructor() {
    super()
    this.type = 'ibfi-hello-flyenv'
  }

  // Renderer input crosses an IPC boundary: accept only a short string.
  hello(name: unknown) {
    return new ForkPromise<HelloAnswer>((resolve) => {
      const clean = typeof name === 'string' ? name.trim().slice(0, 100) : ''
      resolve({
        message: HelloT('greeting', { name: clean || 'FlyEnv' }),
        node: process.versions.node
      })
    })
  }
}

export default new HelloFlyEnv()
