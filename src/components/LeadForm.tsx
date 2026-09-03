import { useState, useId, useRef, useEffect } from 'react'
import { track, submitLead } from '../lib/analytics'
import './LeadForm.css'

type Plan = 'basics' | 'pro' | 'pro_plus' | ''

type FormState = 'idle' | 'submitting' | 'success' | 'failure'

type Props = {
  open: boolean
  initialPlan?: Plan
  onClose: () => void
}

const PLAN_LABELS: Record<string, string> = {
  basics: 'FlowBook Basics',
  pro: 'FlowBook Pro',
  pro_plus: 'FlowBook Pro Plus',
}

export default function LeadForm({ open, initialPlan = '', onClose }: Props) {
  const formId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [name, setName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [plan, setPlan] = useState<Plan>(initialPlan)
  const [formState, setFormState] = useState<FormState>('idle')
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Sync initialPlan when it changes
  useEffect(() => {
    if (open) setPlan(initialPlan)
  }, [open, initialPlan])

  // Drive native dialog
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open) {
      if (!dialog.open) dialog.showModal()
    } else {
      if (dialog.open) dialog.close()
    }
  }, [open])

  // Close on backdrop click
  const handleDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) onClose()
  }

  // Close on Escape (native dialog handles this, but we need to sync state)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const onCancel = () => onClose()
    dialog.addEventListener('cancel', onCancel)
    return () => dialog.removeEventListener('cancel', onCancel)
  }, [onClose])

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Your name is required.'
    if (!email.trim() && !phone.trim()) {
      errs.contact = 'Please provide an email or phone number so we can reach you.'
    }
    if (email.trim() && !/^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{1,63}$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address.'
    }
    if (phone.trim() && !/^[+\d\s\-().]{7,20}$/.test(phone.trim())) {
      errs.phone = 'Please enter a valid phone number.'
    }
    return errs
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (formState === 'submitting') return

    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setErrors({})
    setFormState('submitting')

    try {
      const result = await submitLead({
        name: name.trim(),
        businessName: businessName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        interestedPlan: plan,
      })

      if (result.ok) {
        track('LEAD_SUBMITTED', { planCode: plan || undefined })
        setFormState('success')
      } else {
        setFormState('failure')
      }
    } catch {
      setFormState('failure')
    }
  }

  function handleClose() {
    if (formState === 'submitting') return
    setFormState('idle')
    setErrors({})
    setName('')
    setBusinessName('')
    setEmail('')
    setPhone('')
    setPlan('')
    onClose()
  }

  const nameId = `${formId}-name`
  const businessId = `${formId}-business`
  const emailId = `${formId}-email`
  const phoneId = `${formId}-phone`
  const planId = `${formId}-plan`
  const contactErrorId = `${formId}-contact-err`

  return (
    <dialog
      ref={dialogRef}
      className="lead-form-dialog"
      aria-labelledby={`${formId}-title`}
      aria-modal="true"
      onClick={handleDialogClick}
    >
      <div className="lead-form">
        <div className="lead-form__header">
          <h2 id={`${formId}-title`}>Talk to the FlowBook team</h2>
          <button
            type="button"
            className="lead-form__close"
            aria-label="Close"
            onClick={handleClose}
            disabled={formState === 'submitting'}
          >
            ✕
          </button>
        </div>

        {formState === 'success' ? (
          <div className="lead-form__success" role="status" aria-live="polite">
            <div className="lead-form__success-icon" aria-hidden="true">✓</div>
            <h3>We've got your request.</h3>
            <p>
              Thanks — we've received your request. The FlowBook team will get in touch.
            </p>
            <button type="button" className="lead-form__btn" onClick={handleClose}>
              Done
            </button>
          </div>
        ) : formState === 'failure' ? (
          <div className="lead-form__failure" role="alert" aria-live="assertive">
            <p>
              We couldn't send your request right now. Please try again or contact us directly.
            </p>
            <div className="lead-form__contact-links">
              <a href="mailto:flowbook069@gmail.com">flowbook069@gmail.com</a>
              <span>·</span>
              <a href="tel:+919263776955">92637 76955</a>
            </div>
            <div className="lead-form__footer-actions">
              <button type="button" className="lead-form__btn lead-form__btn--outline" onClick={() => setFormState('idle')}>
                Try again
              </button>
              <button type="button" className="lead-form__btn" onClick={handleClose}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <form className="lead-form__body" onSubmit={handleSubmit} noValidate>
            <p className="lead-form__subtitle">
              Tell us about your restaurant and we'll be in touch shortly.
            </p>

            <div className="lead-form__field">
              <label htmlFor={nameId}>Your name *</label>
              <input
                id={nameId}
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                autoComplete="name"
                maxLength={120}
                aria-required="true"
                aria-describedby={errors.name ? `${nameId}-err` : undefined}
                aria-invalid={!!errors.name}
                disabled={formState === 'submitting'}
              />
              {errors.name && (
                <span id={`${nameId}-err`} className="lead-form__error" role="alert">{errors.name}</span>
              )}
            </div>

            <div className="lead-form__field">
              <label htmlFor={businessId}>Restaurant name</label>
              <input
                id={businessId}
                type="text"
                value={businessName}
                onChange={e => setBusinessName(e.target.value)}
                autoComplete="organization"
                maxLength={200}
                disabled={formState === 'submitting'}
              />
            </div>

            <div className="lead-form__field">
              <label htmlFor={emailId}>Email</label>
              <input
                id={emailId}
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
                maxLength={254}
                aria-describedby={
                  [errors.email ? `${emailId}-err` : '', errors.contact ? contactErrorId : '']
                    .filter(Boolean).join(' ') || undefined
                }
                aria-invalid={!!(errors.email || errors.contact)}
                disabled={formState === 'submitting'}
              />
              {errors.email && (
                <span id={`${emailId}-err`} className="lead-form__error" role="alert">{errors.email}</span>
              )}
            </div>

            <div className="lead-form__field">
              <label htmlFor={phoneId}>Phone</label>
              <input
                id={phoneId}
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                autoComplete="tel"
                maxLength={20}
                aria-describedby={
                  [errors.phone ? `${phoneId}-err` : '', errors.contact ? contactErrorId : '']
                    .filter(Boolean).join(' ') || undefined
                }
                aria-invalid={!!(errors.phone || errors.contact)}
                disabled={formState === 'submitting'}
              />
              {errors.phone && (
                <span id={`${phoneId}-err`} className="lead-form__error" role="alert">{errors.phone}</span>
              )}
            </div>

            {errors.contact && (
              <span id={contactErrorId} className="lead-form__error lead-form__error--block" role="alert">
                {errors.contact}
              </span>
            )}

            <div className="lead-form__field">
              <label htmlFor={planId}>Plan interest</label>
              <select
                id={planId}
                value={plan}
                onChange={e => setPlan(e.target.value as Plan)}
                disabled={formState === 'submitting'}
              >
                <option value="">Not sure yet</option>
                <option value="basics">FlowBook Basics</option>
                <option value="pro">FlowBook Pro</option>
                <option value="pro_plus">FlowBook Pro Plus</option>
              </select>
              {plan && (
                <p className="lead-form__plan-note">
                  {PLAN_LABELS[plan]} selected. We'll tailor our conversation to this.
                </p>
              )}
            </div>

            {/* Honeypot — hidden from real users, must be empty on submission */}
            <input
              type="text"
              name="website_url"
              aria-hidden="true"
              tabIndex={-1}
              style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px' }}
              autoComplete="off"
            />

            <button
              type="submit"
              className="lead-form__btn lead-form__btn--submit"
              disabled={formState === 'submitting'}
              aria-busy={formState === 'submitting'}
            >
              {formState === 'submitting' ? 'Sending…' : 'Send request'}
            </button>

            <p className="lead-form__privacy">
              We only use your details to follow up on this request. No spam.
            </p>
          </form>
        )}
      </div>
    </dialog>
  )
}
