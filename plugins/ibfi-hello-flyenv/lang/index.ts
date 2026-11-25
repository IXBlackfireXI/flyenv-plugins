import en from './en'
import de from './de'

export type HelloLangKey = keyof typeof en

const messages: Record<string, Record<string, string>> = { en, de }

// Side-agnostic: imports nothing from @lang, so render and fork bind their own locale getter.
export const createHelloT =
  (getLocale: () => string) =>
  (key: HelloLangKey, args?: Record<string, string>): string => {
    const locale = `${getLocale() || 'en'}`.toLowerCase()
    const dict = messages[locale] ?? messages[locale.split('-')[0]] ?? messages.en
    let text = dict[key] ?? messages.en[key] ?? key
    for (const [name, value] of Object.entries(args ?? {}))
      text = text.replaceAll(`{${name}}`, value)
    return text
  }
