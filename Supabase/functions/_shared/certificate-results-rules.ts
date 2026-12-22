export const CERTIFICATE_FOLDER = 'https://drive.google.com/drive/folders/1Kx9JCkJ-y-qaPERFdjIXIKgH3AmM2RLI?usp=sharing';
export const CERTIFICATE_KIND = 'certificate_results';
export type RoundResult = { round: number; marks: number | null; maximum: number; qualified: boolean };
export type CertificateResult = { memberId: string; name: string; teamId: string; teamName: string; winnerRank: number | null; rounds: RoundResult[] };
export type CertificatePayload = { version: string; results: CertificateResult[] };
export function validateFinalists(finalists: string[], winners: string[], teams: string[]) {
  if (finalists.length !== 10 || new Set(finalists).size !== 10) throw new Error('Select exactly 10 finalist teams.');
  if (winners.length !== 3 || new Set(winners).size !== 3) throw new Error('Select three different winner teams in first, second and third place.');
  if (finalists.some(id => !teams.includes(id))) throw new Error('A selected team is no longer registered. Refresh the list.');
  if (winners.some(id => !finalists.includes(id))) throw new Error('All three winners must be among the selected 10 finalists.');
}
export function roundResults(teamId: string, finalists: string[], criteria: any[], evaluations: any[]): RoundResult[] {
  return [1, 2, 3].map(round => {
    const rules = criteria.filter(c => Number(c.round) === round && c.active !== false);
    const qualified = round !== 3 || finalists.includes(teamId);
    const scores = rules.map(c => evaluations.find(e => e.team_id === teamId && e.criterion_id === c.id));
    return { round, maximum: rules.reduce((n, c) => n + Number(c.max_marks), 0), qualified,
      marks: qualified && rules.length > 0 && scores.every(s => s && s.marks !== null && Number.isFinite(Number(s.marks)))
        ? Math.round(scores.reduce((n, s) => n + Number(s.marks), 0) * 100) / 100 : null };
  });
}
export function certificateProvider() { return 'lovable' as const; }