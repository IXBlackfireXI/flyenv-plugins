import assert from 'node:assert/strict'
import { test } from 'node:test'
import en from '../lang/en'
import de from '../lang/de'
import { createHelloT } from '../lang'

test('en and de define the same keys', () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort())
})

test('lookup uses the base language, falls back to English and fills arguments', () => {
  assert.equal(createHelloT(() => 'de')('greeting', { name: 'Ada' }), 'Hallo, Ada!')
  assert.equal(createHelloT(() => 'de-AT')('greet'), de.greet)
  assert.equal(createHelloT(() => 'fr')('greet'), en.greet)
})
