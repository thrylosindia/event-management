import type { ComponentType } from 'npm:react@18.3.1'
import { judgeInvite, presentationInvite, memberConfirmation, memberReviewed } from './event-notice.tsx'
import { foodNotice, certificateNotice } from './participant-notice.tsx'
import { foodVolunteerInvite, attendanceVolunteerInvite } from './branded-invitation.tsx'
import { certificateResults } from './certificate-results.tsx'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome.tsx'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'participant-certificate-results': certificateResults,
  'food-volunteer-invite': foodVolunteerInvite,
  'attendance-volunteer-invite': attendanceVolunteerInvite,
  'participant-food-coupon': foodNotice,
  'participant-certificate': certificateNotice,
  'judge-invite': judgeInvite,
  'presentation-manager-invite': presentationInvite,
  'member-change-confirmation': memberConfirmation,
  'member-change-reviewed': memberReviewed,
}
