import * as React from 'npm:react@18.3.1';
import { Body, Button, Container, Head, Heading, Html, Img, Preview, Section, Text } from 'npm:@react-email/components@0.0.22';
import { EMAIL_FONT, EMAIL_LOGO_URL } from '../branded-shell.ts';
import { CERTIFICATE_FOLDER, type CertificatePayload } from '../certificate-results-rules.ts';
import type { TemplateEntry } from './registry.ts';
export function CertificateResultsEmail({ results = [] }: Partial<CertificatePayload>) {
  const winner = results.some(r => r.winnerRank);
  const text = { color: '#d7d7d7', fontSize: '15px', lineHeight: '1.7', fontFamily: EMAIL_FONT };
  return <Html lang="en"><Head /><Preview>{winner ? 'Congratulations, winners!' : 'Your round-wise results and certificate'} — AARAMBHATHON 2.0</Preview>
    <Body style={{ margin: 0, backgroundColor: '#ffffff', fontFamily: EMAIL_FONT }}>
      <Section style={{ backgroundColor: '#000000', padding: '32px 12px' }}><Container style={{ maxWidth: '620px' }}>
        <Section style={{ textAlign: 'center', padding: '20px 24px' }}><Img src={EMAIL_LOGO_URL} width="78" alt="AARAMBHATHON" style={{ margin: '0 auto' }} /><Heading style={{ color: '#ffffff', fontSize: '28px' }}>AARAMBHATHON 2.0</Heading><Text style={text}>aarambhathon.in</Text></Section>
        <Section style={{ borderTop: '1px solid #2e2e2e', padding: '24px' }}>
          <Heading style={{ color: '#ffffff', fontSize: '30px' }}>{winner ? 'Congratulations, winners!' : 'Your results & certificate'}</Heading>
          {results.map(r => <Section key={r.memberId} style={{ border: '1px solid #2e2e2e', borderRadius: '8px', padding: '18px', marginBottom: '18px' }}>
            <Text style={text}>Dear <strong>{r.name}</strong>,</Text><Text style={text}>{r.teamName} · {r.teamId}<br />Participant: {r.memberId}</Text>
            <Text style={text}>{r.winnerRank ? `Congratulations! Your team secured ${['', '1st', '2nd', '3rd'][r.winnerRank]} place at AARAMBHATHON 2.0.` : r.rounds[2]?.qualified ? 'Congratulations on reaching the Top 10 final round!' : 'Thank you for participating in AARAMBHATHON 2.0.'}</Text>
            {r.rounds.map(rd => <Text key={rd.round} style={{ ...text, borderTop: '1px solid #2e2e2e', paddingTop: '10px', margin: '10px 0' }}><strong>Round {rd.round}</strong><br />{!rd.qualified ? 'Not qualified' : rd.marks === null ? 'Not evaluated yet' : `${rd.marks} / ${rd.maximum} marks`}</Text>)}
          </Section>)}
          <Text style={text}>Your certificate is available in the certificate folder. No passcode is required.</Text>
          <Button href={CERTIFICATE_FOLDER} style={{ backgroundColor: '#ffffff', color: '#000000', padding: '15px 28px', borderRadius: '8px', fontWeight: 700 }}>Get certificate</Button>
          <Text style={text}>Warm regards,<br />Team AARAMBHATHON</Text>
        </Section><Section style={{ borderTop: '1px solid #2e2e2e', padding: '24px', textAlign: 'center' }}><Img src={EMAIL_LOGO_URL} width="54" alt="" style={{ margin: '0 auto' }} /><Text style={text}>AARAMBHATHON<br />INNOVATE • COLLABORATE • ELEVATE<br />aarambhathon.in</Text></Section>
      </Container></Section>
    </Body></Html>;
}
export const certificateResults = { component: CertificateResultsEmail,
  subject: (p: Record<string, any>) => p.results?.some((r: any) => r.winnerRank) ? 'Congratulations, winners! Results & certificate — AARAMBHATHON 2.0' : 'Your round-wise results & certificate — AARAMBHATHON 2.0',
  displayName: 'Participant results and Drive certificate', previewData: { results: [{ memberId: 'MEMBER', name: 'Participant', teamId: 'TEAM', teamName: 'Team', winnerRank: 1, rounds: [{ round: 1, marks: 25, maximum: 30, qualified: true }, { round: 2, marks: 60, maximum: 70, qualified: true }, { round: 3, marks: 45, maximum: 50, qualified: true }] }] }
} satisfies TemplateEntry;