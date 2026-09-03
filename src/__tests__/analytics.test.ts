// WEB-01..WEB-08, WEB-13..WEB-15: analytics client unit tests
//
// These run in jsdom (no real network). fetch is mocked.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

type MockCall = [string, RequestInit]

// Mock fetch globally
const fetchMock = vi.fn(() => Promise.resolve({ ok: true, json: async () => ({ ok: true }) }))
globalThis.fetch = fetchMock as unknown as typeof fetch

// Navigator.sendBeacon not available in jsdom — analytics falls back to fetch.

beforeEach(() => {
  sessionStorage.clear()
  fetchMock.mockClear()
  // Reset module registry so getOrCreateSession sees fresh sessionStorage
  vi.resetModules()
})

afterEach(() => {
  sessionStorage.clear()
})

// ─── WEB-02: session ID creation ─────────────────────────────────────────────

describe('WEB-02: session ID created on first call', () => {
  it('creates a non-empty session ID', async () => {
    const { getOrCreateSession } = await import('../lib/analytics')
    const session = getOrCreateSession()
    expect(session.sessionId).toBeTruthy()
    expect(session.sessionId.length).toBeGreaterThan(0)
  })
})

// ─── WEB-03: session ID reuse ─────────────────────────────────────────────────

describe('WEB-03: session ID reused within same tab', () => {
  it('returns the same session ID on subsequent calls', async () => {
    const { getOrCreateSession } = await import('../lib/analytics')
    const s1 = getOrCreateSession()
    const s2 = getOrCreateSession()
    expect(s1.sessionId).toBe(s2.sessionId)
  })
})

// ─── WEB-04: UTM capture ──────────────────────────────────────────────────────

describe('WEB-04: UTM params captured from URL', () => {
  it('captures known UTM fields', async () => {
    Object.defineProperty(window, 'location', {
      writable: true,
      value: {
        ...window.location,
        search: '?utm_source=google&utm_medium=cpc&utm_campaign=test_camp&utm_content=ad1&utm_term=pos',
        pathname: '/',
      },
    })

    const { getOrCreateSession } = await import('../lib/analytics')
    const session = getOrCreateSession()
    expect(session.utm_source).toBe('google')
    expect(session.utm_medium).toBe('cpc')
    expect(session.utm_campaign).toBe('test_camp')
    expect(session.utm_content).toBe('ad1')
    expect(session.utm_term).toBe('pos')
  })
})

// ─── WEB-05: unknown query params excluded ────────────────────────────────────

describe('WEB-05: unknown query params not captured', () => {
  it('does not include arbitrary query params in session', async () => {
    Object.defineProperty(window, 'location', {
      writable: true,
      value: {
        ...window.location,
        search: '?token=secret&email=user@example.com&utm_source=direct',
        pathname: '/',
      },
    })

    const { getOrCreateSession } = await import('../lib/analytics')
    const session = getOrCreateSession()

    const raw = JSON.stringify(session)
    expect(raw).not.toContain('token')
    expect(raw).not.toContain('secret')
    expect(raw).not.toContain('user@example.com')
    expect(session.utm_source).toBe('direct')
  })
})

// ─── WEB-06: CTA click tracks event ──────────────────────────────────────────

describe('WEB-06: track() sends CTA_CLICK event', () => {
  it('calls fetch with track_event action', async () => {
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { track } = await import('../lib/analytics')
    track('CTA_CLICK', { ctaKey: 'hero_book_demo' })

    await Promise.resolve()

    expect(fetchMock).toHaveBeenCalledOnce()
    const calls = fetchMock.mock.calls as unknown as MockCall[]
    const [url, options] = calls[0]
    expect(url).toContain('website-ingest')
    const body = JSON.parse(options.body as string)
    expect(body.action).toBe('track_event')
    expect(body.event_type).toBe('CTA_CLICK')
    expect(body.cta_key).toBe('hero_book_demo')
  })
})

// ─── WEB-07: plan CTA includes plan_code ─────────────────────────────────────

describe('WEB-07: plan CTA click includes plan_code', () => {
  it('sends plan_code in payload', async () => {
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { track } = await import('../lib/analytics')
    track('CTA_CLICK', { ctaKey: 'pricing_pro', planCode: 'pro' })

    await Promise.resolve()

    const calls = fetchMock.mock.calls as unknown as MockCall[]
    const [, options] = calls[0]
    const body = JSON.parse(options.body as string)
    expect(body.plan_code).toBe('pro')
  })
})

// ─── WEB-08: analytics failure does not throw ─────────────────────────────────

describe('WEB-08: analytics failure does not throw', () => {
  it('swallows fetch errors silently', async () => {
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'
    fetchMock.mockRejectedValueOnce(new Error('network error'))

    const { track } = await import('../lib/analytics')
    expect(() => track('PAGE_VIEW')).not.toThrow()
    await Promise.resolve()
  })
})

// ─── WEB-13: unknown event type guarded at Edge Function level ──────────────

describe('WEB-13: unknown event type guarded at Edge Function level', () => {
  it('track() does not throw for unknown types — Edge Function rejects them', async () => {
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { track } = await import('../lib/analytics')
    expect(() => (track as (e: string) => void)('ARBITRARY_EVIL_EVENT')).not.toThrow()
  })
})

// ─── WEB-14: arbitrary payload not sent ──────────────────────────────────────

describe('WEB-14: track() only sends known fields', () => {
  it('payload does not include extra fields', async () => {
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { track } = await import('../lib/analytics')
    track('PAGE_VIEW')

    await Promise.resolve()

    const calls = fetchMock.mock.calls as unknown as MockCall[]
    const [, options] = calls[0]
    const body = JSON.parse(options.body as string)
    const allowedKeys = new Set([
      'action', 'session_id', 'event_type', 'path',
      'plan_code', 'cta_key',
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
      'referrer_host',
    ])
    for (const key of Object.keys(body)) {
      expect(allowedKeys.has(key), `unexpected key: ${key}`).toBe(true)
    }
  })
})

// ─── WEB-15: service_role absent from client bundle ───────────────────────────

describe('WEB-15: service_role key not in analytics module', () => {
  it('analytics module source does not contain service_role string', async () => {
    const { readFileSync } = await import('fs')
    const { resolve, dirname } = await import('path')
    const { fileURLToPath } = await import('url')
    const dir = dirname(fileURLToPath(import.meta.url))
    const src = readFileSync(resolve(dir, '../lib/analytics.ts'), 'utf-8')
    expect(src).not.toContain('service_role')
    expect(src).not.toContain('SUPABASE_SERVICE_ROLE_KEY')
    expect(src).toContain('VITE_INGEST_URL')
  })
})
