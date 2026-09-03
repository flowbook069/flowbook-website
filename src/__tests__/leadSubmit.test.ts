// WEB-01, WEB-09..WEB-12: lead submission tests

import { describe, it, expect, vi, beforeEach } from 'vitest'

type MockCall = [string, RequestInit]

const successFetch = vi.fn(() =>
  Promise.resolve({ ok: true, json: async () => ({ ok: true }) })
)
const failFetch = vi.fn(() =>
  Promise.resolve({ ok: false, json: async () => ({ error: 'server_error' }) })
)

beforeEach(() => {
  sessionStorage.clear()
  vi.resetModules()
  successFetch.mockClear()
  failFetch.mockClear()
})

// ─── WEB-01: PAGE_VIEW event ─────────────────────────────────────────────────

describe('WEB-01: track PAGE_VIEW sends correct payload', () => {
  it('sends PAGE_VIEW with session_id and path', async () => {
    const mockFetch = vi.fn(() =>
      Promise.resolve({ ok: true, json: async () => ({ ok: true }) })
    )
    globalThis.fetch = mockFetch as unknown as typeof fetch
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { track } = await import('../lib/analytics')
    track('PAGE_VIEW')
    await Promise.resolve()

    expect(mockFetch).toHaveBeenCalledOnce()
    const calls = mockFetch.mock.calls as unknown as MockCall[]
    const [, options] = calls[0]
    const body = JSON.parse(options.body as string)
    expect(body.event_type).toBe('PAGE_VIEW')
    expect(body.session_id).toBeTruthy()
    expect(typeof body.path).toBe('string')
  })
})

// ─── WEB-09: submitLead sends all fields ─────────────────────────────────────

describe('WEB-09: submitLead sends name in payload', () => {
  it('includes name field in request body', async () => {
    globalThis.fetch = successFetch as unknown as typeof fetch
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { submitLead } = await import('../lib/analytics')
    await submitLead({
      name: 'Ravi Kumar',
      businessName: 'Ravi Dhabha',
      email: 'ravi@example.com',
      phone: '',
      interestedPlan: 'pro',
    })

    expect(successFetch).toHaveBeenCalledOnce()
    const calls = successFetch.mock.calls as unknown as MockCall[]
    const [, options] = calls[0]
    const body = JSON.parse(options.body as string)
    expect(body.action).toBe('submit_lead')
    expect(body.name).toBe('Ravi Kumar')
    expect(body.business_name).toBe('Ravi Dhabha')
    expect(body.email).toBe('ravi@example.com')
    expect(body.interested_plan).toBe('pro')
  })
})

// ─── WEB-10: lead success ─────────────────────────────────────────────────────

describe('WEB-10: submitLead returns ok:true on server success', () => {
  it('resolves with ok: true', async () => {
    globalThis.fetch = successFetch as unknown as typeof fetch
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { submitLead } = await import('../lib/analytics')
    const result = await submitLead({
      name: 'Test User',
      businessName: '',
      email: 'test@example.com',
      phone: '',
      interestedPlan: '',
    })
    expect(result.ok).toBe(true)
  })
})

// ─── WEB-11: lead server failure ─────────────────────────────────────────────

describe('WEB-11: submitLead returns ok:false on server failure', () => {
  it('resolves with ok: false when server returns !ok', async () => {
    globalThis.fetch = failFetch as unknown as typeof fetch
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { submitLead } = await import('../lib/analytics')
    const result = await submitLead({
      name: 'Test User',
      businessName: '',
      email: 'test@example.com',
      phone: '',
      interestedPlan: '',
    })
    expect(result.ok).toBe(false)
  })
})

// ─── WEB-12: honeypot field ───────────────────────────────────────────────────

describe('WEB-12: honeypot field always empty in legitimate submission', () => {
  it('includes website_url as empty string', async () => {
    globalThis.fetch = successFetch as unknown as typeof fetch
    import.meta.env.VITE_INGEST_URL = 'https://example.supabase.co/functions/v1/website-ingest'

    const { submitLead } = await import('../lib/analytics')
    await submitLead({
      name: 'Legit User',
      businessName: '',
      email: 'legit@example.com',
      phone: '',
      interestedPlan: '',
    })

    const calls = successFetch.mock.calls as unknown as MockCall[]
    const [, options] = calls[0]
    const body = JSON.parse(options.body as string)
    expect(body.website_url).toBe('')
  })
})
