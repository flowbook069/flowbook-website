// First-party anonymous website analytics.
//
// Privacy contract:
//   - session_id is random per browser tab (sessionStorage), never persisted to localStorage.
//   - Only known UTM params forwarded; all other query params stripped.
//   - No IP, User-Agent, fingerprint, or cross-site identifiers stored.
//   - Analytics failures are silently ignored — never block navigation or form submission.

const INGEST_URL = import.meta.env.VITE_INGEST_URL as string | undefined;

const KNOWN_UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
type UTMKey = (typeof KNOWN_UTM)[number];

export type SessionAttribution = {
  sessionId: string;
  landingPath: string;
  referrerHost: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
};

const SESSION_KEY = "fb_session";

function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function parseUTM(search: string): Record<UTMKey, string | null> {
  const params = new URLSearchParams(search);
  const result = {} as Record<UTMKey, string | null>;
  for (const key of KNOWN_UTM) {
    const val = params.get(key);
    result[key] = val ? val.slice(0, 200) : null;
  }
  return result;
}

function sanitizeReferrerHost(): string | null {
  try {
    const ref = document.referrer;
    if (!ref) return null;
    const u = new URL(ref);
    if (u.hostname === location.hostname) return null;
    return u.hostname.slice(0, 200);
  } catch {
    return null;
  }
}

export function getOrCreateSession(): SessionAttribution {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as SessionAttribution;
      if (parsed.sessionId) return parsed;
    }
  } catch {
    // sessionStorage unavailable (private mode, storage blocked)
  }

  const utm = parseUTM(location.search);
  const session: SessionAttribution = {
    sessionId: generateId(),
    landingPath: location.pathname.slice(0, 500),
    referrerHost: sanitizeReferrerHost(),
    ...utm,
  };

  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }

  return session;
}

type EventType =
  | "PAGE_VIEW"
  | "PLAN_VIEW"
  | "CTA_CLICK"
  | "LEAD_FORM_OPEN"
  | "LEAD_SUBMITTED"
  | "EMAIL_CLICK"
  | "PHONE_CLICK";

type TrackProps = {
  planCode?: string;
  ctaKey?: string;
};

export function track(event: EventType, props: TrackProps = {}): void {
  if (!INGEST_URL) return;

  const session = getOrCreateSession();

  const payload = {
    action: "track_event",
    session_id: session.sessionId,
    event_type: event,
    path: location.pathname,
    plan_code: props.planCode ?? null,
    cta_key: props.ctaKey ?? null,
    utm_source: session.utm_source,
    utm_medium: session.utm_medium,
    utm_campaign: session.utm_campaign,
    utm_content: session.utm_content,
    utm_term: session.utm_term,
    referrer_host: session.referrerHost,
  };

  // Fire-and-forget: tracking must never block navigation.
  if (typeof navigator !== "undefined" && navigator.sendBeacon) {
    try {
      navigator.sendBeacon(INGEST_URL, JSON.stringify(payload));
      return;
    } catch {
      // fall through to fetch
    }
  }

  fetch(INGEST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => undefined);
}

export type LeadPayload = {
  name: string;
  businessName: string;
  email: string;
  phone: string;
  interestedPlan: string;
};

export async function submitLead(lead: LeadPayload): Promise<{ ok: boolean }> {
  if (!INGEST_URL) return { ok: false };

  const session = getOrCreateSession();

  const payload = {
    action: "submit_lead",
    name: lead.name,
    business_name: lead.businessName,
    email: lead.email || undefined,
    phone: lead.phone || undefined,
    interested_plan: lead.interestedPlan || undefined,
    utm_source: session.utm_source,
    utm_medium: session.utm_medium,
    utm_campaign: session.utm_campaign,
    utm_content: session.utm_content,
    utm_term: session.utm_term,
    session_id: session.sessionId,
    landing_path: session.landingPath,
    // honeypot — always empty from legitimate form
    website_url: "",
  };

  const res = await fetch(INGEST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) return { ok: false };
  const data = await res.json() as { ok?: boolean };
  return { ok: data.ok === true };
}
