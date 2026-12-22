import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Img, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import { EMAIL_FONT, EMAIL_LOGO_URL, EMAIL_SITE } from '../branded-shell.ts'
import type { TemplateEntry } from './registry.ts'

const colors = { background: '#000000', panel: '#050505', border: '#2e2e2e', text: '#ffffff', copy: '#d7d7d7', muted: '#c9c9c9' }
const text = { fontFamily: EMAIL_FONT, color: colors.copy, fontSize: '16px', lineHeight: '1.7' }
const card = { backgroundColor: colors.panel, border: `1px solid ${colors.border}`, borderRadius: '18px', padding: '22px 24px', marginBottom: '18px' }
const routes = { judge: 'https://aarambhathon.in/judgement-portal', presentation: 'https://aarambhathon.in/presentation-manager', food: 'https://aarambhathon.in/food-distribution-volunteer', attendance: 'https://aarambhathon.in/attendance-dashboard' }
const details = {
  judge: { title: 'Judge invitation', dashboard: 'judge', label: 'Judging panel', name: 'Judge', team: 'judging panel', description: 'Your assigned teams and marking rounds will appear in your dashboard.' },
  presentation: { title: 'Presentation evaluator invitation', dashboard: 'presentation evaluator', label: 'Presentation evaluation', name: 'Presentation evaluator', team: 'presentation evaluation team', description: 'Your assigned teams and marking rounds will appear in your dashboard.' },
  food: { title: 'Food volunteer invitation', dashboard: 'food volunteer', label: 'Food distribution', name: 'Food volunteer', team: 'food distribution volunteer team', description: 'Your dashboard is ready for scanning participant food coupons and recording distribution.' },
  attendance: { title: 'Attendance volunteer invitation', dashboard: 'attendance volunteer', label: 'Attendance', name: 'Attendance volunteer', team: 'attendance volunteer team', description: 'Your dashboard is ready for scanning participant attendance QR codes and recording entry.' },
}

function Invitation({ name, role }: { name?: string; role: keyof typeof routes }) {
  const { title, dashboard, label, name: fallbackName, team, description } = details[role]
  return <Html lang="en"><Head /><Preview>{title} — AARAMBHATHON 2.0</Preview>
    <Body style={{ margin: '0', padding: '0', backgroundColor: '#ffffff', fontFamily: EMAIL_FONT }}>
      <Section style={{ backgroundColor: colors.background, padding: '32px 12px' }}>
        <Container style={{ maxWidth: '620px', width: '100%', backgroundColor: colors.background }}>
          <Section style={{ padding: '20px 24px 0', textAlign: 'center' }}>
            <Img src={EMAIL_LOGO_URL} width="78" alt="AARAMBHATHON" style={{ margin: '0 auto 14px' }} />
            <Text style={{ color: colors.text, fontSize: '30px', fontWeight: 800, letterSpacing: '3px', margin: '0' }}>AARAMBHATHON</Text>
            <Text style={{ ...text, fontSize: '15px', color: colors.muted, margin: '8px 0 24px' }}>{EMAIL_SITE}</Text>
          </Section>
          <Section style={{ borderTop: `1px solid ${colors.border}`, padding: '18px 26px 8px' }}>
            <Text style={{ ...text, fontSize: '12px', color: colors.muted, letterSpacing: '3px', textTransform: 'uppercase' }}>{label}</Text>
            <Heading style={{ color: colors.text, fontFamily: EMAIL_FONT, fontSize: '34px', lineHeight: '1.2', margin: '14px 0 16px' }}>{title}</Heading>
            <Text style={text}>Dear <strong style={{ color: colors.text }}>{name || fallbackName}</strong>, you have been added to the AARAMBHATHON 2.0 {team}.</Text>
          </Section>
          <Section style={{ padding: '0 26px' }}>
            <Section style={card}>
              <Text style={{ ...text, color: colors.text, fontSize: '14px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '3px', margin: '0' }}>Your {dashboard} dashboard</Text>
              <Text style={{ ...text, margin: '12px 0 0' }}>{description}</Text>
            </Section>
            <Section style={{ textAlign: 'center', margin: '6px auto 20px' }}>
              <Button href={routes[role]} style={{ backgroundColor: colors.text, color: colors.background, padding: '15px 28px', borderRadius: '12px', fontWeight: 700, fontSize: '15px' }}>Open {dashboard} dashboard</Button>
            </Section>
            <Section style={card}><Text style={{ ...text, color: colors.muted, fontSize: '14px', margin: '0' }}>Sign in using the email address that received this invitation.</Text></Section>
          </Section>
          <Section style={{ borderTop: `1px solid ${colors.border}`, padding: '28px 26px 30px', textAlign: 'center' }}>
            <Img src={EMAIL_LOGO_URL} width="54" alt="" style={{ margin: '0 auto 10px' }} />
            <Text style={{ ...text, color: colors.text, fontSize: '20px', fontWeight: 800, letterSpacing: '3px', margin: '0' }}>AARAMBHATHON</Text>
            <Text style={{ ...text, color: colors.muted, fontSize: '11px', letterSpacing: '3px', margin: '10px 0 0' }}>INNOVATE • COLLABORATE • ELEVATE</Text>
            <Text style={{ ...text, fontSize: '13px', color: colors.muted, margin: '8px 0 0' }}>{EMAIL_SITE}</Text>
          </Section>
        </Container>
      </Section>
    </Body>
  </Html>
}

export const judgeInvite = { component: ({ name }: { name?: string }) => <Invitation name={name} role="judge" />, subject: 'Your judge dashboard invitation — AARAMBHATHON 2.0', displayName: 'Judge invitation', previewData: { name: 'Judge' } } satisfies TemplateEntry
export const presentationInvite = { component: ({ name }: { name?: string }) => <Invitation name={name} role="presentation" />, subject: 'Your presentation evaluator invitation — AARAMBHATHON 2.0', displayName: 'Presentation evaluator invitation', previewData: { name: 'Presentation evaluator' } } satisfies TemplateEntry
export const foodVolunteerInvite = { component: ({ name }: { name?: string }) => <Invitation name={name} role="food" />, subject: 'Your food volunteer invitation — AARAMBHATHON 2.0', displayName: 'Food volunteer invitation', previewData: { name: 'Food volunteer' } } satisfies TemplateEntry
export const attendanceVolunteerInvite = { component: ({ name }: { name?: string }) => <Invitation name={name} role="attendance" />, subject: 'Your attendance volunteer invitation — AARAMBHATHON 2.0', displayName: 'Attendance volunteer invitation', previewData: { name: 'Attendance volunteer' } } satisfies TemplateEntry