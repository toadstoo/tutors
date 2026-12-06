import assert from 'node:assert/strict'
import test from 'node:test'
import { API_SESSION_EXPIRED_EVENT, api } from './client.js'

function mockUnauthorizedBrowser(t, token) {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const originalFetch = globalThis.fetch
  const events = []
  let storedToken = token
  const localStorage = {
    getItem: (key) => key === 'tutor-api-token' ? storedToken : null,
    removeItem: (key) => {
      if (key === 'tutor-api-token') storedToken = null
    },
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage,
      dispatchEvent: (event) => {
        events.push(event.type)
        return true
      },
    },
  })
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'Недействительная сессия.' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  })

  t.after(() => {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow)
    else delete globalThis.window
    globalThis.fetch = originalFetch
  })

  return { events, getToken: () => storedToken }
}

test('protected API 401 clears the token and broadcasts session expiration', async (t) => {
  const browser = mockUnauthorizedBrowser(t, 'expired-token')

  await assert.rejects(api.favorites(), /Недействительная сессия\./)

  assert.equal(browser.getToken(), null)
  assert.deepEqual(browser.events, [API_SESSION_EXPIRED_EVENT])
})

test('login 401 does not clear an existing session token', async (t) => {
  const browser = mockUnauthorizedBrowser(t, 'existing-token')

  await assert.rejects(api.login('student@example.com', 'wrong-password'), /Недействительная сессия\./)

  assert.equal(browser.getToken(), 'existing-token')
  assert.deepEqual(browser.events, [])
})
