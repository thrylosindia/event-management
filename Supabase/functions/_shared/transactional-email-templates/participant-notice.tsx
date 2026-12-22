import * as React from 'npm:react@18.3.1';
import { Html, Head, Body, Section, Container, Img, Heading, Text, Button, Preview } from 'npm:@react-email/components@0.0.22';
import { EMAIL_FONT, EMAIL_LOGO_URL } from '../branded-shell.ts';
import type { TemplateEntry } from './registry.ts';
type Props = { name?: string; memberId?: string; teamId?: string; meal?: string; token?: string; url?: string; passcode?: string };
function Notice(p: Props & { food?: boolean }) {
  const title = p.food ? `Your ${p.meal || 'meal'} food coupon` : 'Your participation certificate';
  return <Html><Head /><Preview>{title} — AARAMBHATHON 2.0</Preview><Body style={{ backgroundColor: '#ffffff', margin: 0, fontFamily: EMAIL_FONT }}>
    <Section style={{ backgroundColor: '#000000', padding: '32px 12px', color: '#ffffff' }}><Container style={{ maxWidth: '620px' }}>
      <Img src={EMAIL_LOGO_URL} alt="AARAMBHATHON" width="78" style={{ margin: '0 auto' }} /><Heading style={{ textAlign: 'center' }}>AARAMBHATHON 2.0</Heading>
      <Section style={{ borderTop: '1px solid #2e2e2e', padding: '24px' }}><Heading>{title}</Heading><Text>Dear {p.name || 'Participant'},</Text>
      <Text>Participant: {p.memberId}<br />Team: {p.teamId}</Text>
      {p.food ? <><Text>{p.meal} · One serving</Text><Img src={`https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=8&data=${encodeURIComponent(p.token || '')}`} width="240" alt="Personal food coupon QR" style={{ margin: '20px auto' }} /><Text style={{ textAlign: 'center' }}>{p.token}</Text><Text>Show your personal QR at the food counter. Each coupon can be used only once.</Text></> : <><Text>Thank you for participating in AARAMBHATHON 2.0. Your certificate is ready.</Text><Text>Certificate passcode: {p.passcode}</Text><Button href={p.url} style={{ backgroundColor: '#ffffff', color: '#000000', padding: '15px 28px', borderRadius: '8px', fontWeight: 700 }}>Download certificate</Button></>}
      </Section><Section style={{ borderTop: '1px solid #2e2e2e', textAlign: 'center', padding: '24px' }}><Text>AARAMBHATHON<br />INNOVATE • COLLABORATE • ELEVATE<br />aarambhathon.in</Text></Section>
    </Container></Section></Body></Html>;
}
export const foodNotice = { component: (p: Props) => <Notice {...p} food />, subject: (p: Record<string, any>) => `Your ${p.meal} food coupon — AARAMBHATHON`, displayName: 'Personal food coupon' } satisfies TemplateEntry;
export const certificateNotice = { component: (p: Props) => <Notice {...p} />, subject: 'Your participation certificate — AARAMBHATHON 2.0', displayName: 'Participation certificate' } satisfies TemplateEntry;