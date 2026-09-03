import { useState, useCallback, useEffect } from 'react'
import Footer from './components/Footer'
import FinalCTA from './components/FinalCTA'
import FAQ from './components/FAQ'
import Hero from './components/Hero'
import LeadForm from './components/LeadForm'
import MobileStaffViews from './components/MobileStaffViews'
import Navbar from './components/Navbar'
import OrderStory from './components/OrderStory'
import OwnerBrief from './components/OwnerBrief'
import PricingPlans from './components/PricingPlans'
import ScrollRevealRuntime from './components/ScrollRevealRuntime'
import SmartCRM from './components/SmartCRM'
import { LeadFormContext } from './lib/leadFormContext'
import { track, getOrCreateSession } from './lib/analytics'

export default function App() {
  const [formOpen, setFormOpen] = useState(false)
  const [formPlan, setFormPlan] = useState('')

  // Record PAGE_VIEW once on mount
  useEffect(() => {
    getOrCreateSession()
    track('PAGE_VIEW')
  }, [])

  const openLeadForm = useCallback((plan?: string) => {
    setFormPlan(plan ?? '')
    setFormOpen(true)
    track('LEAD_FORM_OPEN', { planCode: plan })
  }, [])

  const closeLeadForm = useCallback(() => setFormOpen(false), [])

  return (
    <LeadFormContext.Provider value={openLeadForm}>
      <ScrollRevealRuntime />
      <Navbar />
      <main>
        <Hero />
        <OrderStory />
        <SmartCRM />
        <OwnerBrief />
        <MobileStaffViews />
        <PricingPlans />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
      <LeadForm
        open={formOpen}
        initialPlan={formPlan as '' | 'basics' | 'pro' | 'pro_plus'}
        onClose={closeLeadForm}
      />
    </LeadFormContext.Provider>
  )
}
