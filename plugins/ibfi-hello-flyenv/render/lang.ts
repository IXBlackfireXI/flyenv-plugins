import { AppI18n } from '@lang/index'
import { createHelloT } from '../lang'

export const HelloT = createHelloT(() => `${AppI18n().global.locale ?? 'en'}`)
