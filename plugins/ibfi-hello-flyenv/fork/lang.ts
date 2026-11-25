import { AppI18n } from '@lang/runtime'
import { createHelloT } from '../lang'

// AppI18n is the fork process's live i18n instance (host bridge); older hosts fall back to English.
const getLocale = () => {
  try {
    return `${AppI18n?.()?.global?.locale ?? 'en'}`
  } catch {
    return 'en'
  }
}

export const HelloT = createHelloT(getLocale)
