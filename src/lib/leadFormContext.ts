import { createContext, useContext } from 'react'

export type OpenLeadForm = (plan?: string) => void

export const LeadFormContext = createContext<OpenLeadForm>(() => undefined)

export function useLeadForm(): OpenLeadForm {
  return useContext(LeadFormContext)
}
