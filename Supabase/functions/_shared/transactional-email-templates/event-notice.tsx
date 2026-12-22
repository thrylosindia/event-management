import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
export { judgeInvite, presentationInvite } from './branded-invitation.tsx'

interface Props { name?: string; team?: string; link?: string; kind?: string; note?: string }
const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', margin: '0' }
const panel = { backgroundColor: '#080d12', padding: '32px', margin: '24px auto', maxWidth: '580px', color: '#ffffff' }
const copy = { color: '#d3e4ed', fontSize: '16px', lineHeight: '26px' }
const action = { backgroundColor: '#00c2ff', color: '#05121a', padding: '14px 24px', borderRadius: '6px', fontWeight: 'bold' as const }

const MemberConfirmation = ({ name = 'Participant', team = 'your team', link }: Props) => <Html><Head /><Preview>Please review your team membership change</Preview><Body style={main}><Container style={panel}><Text style={{ color: '#00c2ff', fontWeight: 'bold' }}>AARAMBHATHON 2.0</Text><Heading>Confirm your team change</Heading><Text style={copy}>Dear {name}, the leader of {team} has requested that you leave the team. Review the request and accept or refuse using your private confirmation link.</Text><Button style={action} href={link}>Review and respond</Button><Text style={copy}>If this was unexpected, choose “I do not agree”. A coordinator may separately review and override a request.</Text></Container></Body></Html>
const MemberReviewed = ({ name = 'Team leader', team, kind, note }: Props) => <Html><Head /><Preview>Your team change request has been reviewed</Preview><Body style={main}><Container style={panel}><Text style={{ color: '#00c2ff', fontWeight: 'bold' }}>AARAMBHATHON 2.0</Text><Heading>Team change {kind}</Heading><Text style={copy}>Dear {name}, the change request for {team} has been {kind}.{kind === 'approved' ? ' The updated roster and leadership are now saved.' : ' Your roster remains unchanged.'}</Text>{note && <Text style={copy}>Coordinator note: {note}</Text>}<Button style={action} href="https://aarambhathon.in/team-status">View team status</Button></Container></Body></Html>
export const memberConfirmation = { component: MemberConfirmation, subject: 'Please confirm your team change — AARAMBHATHON', displayName: 'Outgoing member confirmation', previewData: { name: 'Participant', team: 'Sample team', link: 'https://aarambhathon.in/member-confirm' } } satisfies TemplateEntry
export const memberReviewed = { component: MemberReviewed, subject: 'Team change request reviewed — AARAMBHATHON', displayName: 'Team change reviewed', previewData: { kind: 'approved', team: 'Sample team' } } satisfies TemplateEntry