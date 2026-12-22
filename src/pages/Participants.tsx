import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Search, ArrowLeft, Star, Users, X, GraduationCap, Hash, AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import LaserFlow from "@/components/LaserFlow";
import ResilientImage from "@/components/ResilientImage";
import { motion, AnimatePresence } from "framer-motion";

const Participants = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTeam, setSelectedTeam] = useState<any>(null);
  const [marksDetail, setMarksDetail] = useState<any>(null);
  const [marksLoading, setMarksLoading] = useState(false);
  const navigate = useNavigate();

  // Category-wise marks are only available once results are released; the
  // public view already hides totals until then (marks arrives null).
  useEffect(() => {
    setMarksDetail(null);
    if (!selectedTeam || selectedTeam.marks == null) return;
    setMarksLoading(true);
    (async () => {
      const { data } = await supabase.rpc("public_team_marks" as any, { _team_id: selectedTeam.team_id });
      setMarksDetail((data as any)?.released ? data : null);
      setMarksLoading(false);
    })();
  }, [selectedTeam?.team_id]);

  // Results are static once published: fetch ONCE via the privacy-safe public
  // view (only the columns this page renders), then serve everything from
  // cache. No polling, no refetch-on-focus, no per-team/per-member queries.
  const { data: teams, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["Participants"],
    queryFn: async () => (await snapshotRows<any>("public_teams", async () => {
      const { data, error } = await supabase
        .from("public_teams" as any)
        .select("team_id, team_name, team_logo_url, marks, team_leader, team_members, member_details")
        .order("marks", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return (data || []) as any[];
    })).slice().sort((a: any, b: any) => (b.marks ?? -1) - (a.marks ?? -1)),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: 2,
    retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
  });

  const filteredTeams = teams?.filter(
    (team) =>
      team.team_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      team.team_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getInitials = (name: string) => name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '??';

  const getMembers = (team: any) => {
    const details = (team.member_details as any[]) || [];
    if (details.length > 0) {
      const leader = details.find((d: any) => d.role === "leader") || details[0];
      return { leader, members: details.filter((d: any) => d !== leader) };
    }
    return { leader: { name: team.team_leader, photo_url: null }, members: (team.team_members || []).filter((m: string) => m.trim()).map((m: string) => ({ name: m, photo_url: null })) };
  };

  const getAllMembers = (team: any) => {
    const details = (team.member_details as any[]) || [];
    if (details.length > 0) return details;
    const result: any[] = [{ name: team.team_leader, role: "leader" }];
    (team.team_members || []).filter((m: string) => m.trim()).forEach((m: string) => result.push({ name: m, role: "member" }));
    return result;
  };

  return (
    <div className="min-h-screen py-20 px-4 relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none" style={{ mixBlendMode: 'screen', opacity: 0.9, zIndex: 0 }}>
        <LaserFlow color="#4eb8ff" wispDensity={3.5} wispIntensity={10} wispSpeed={25} flowSpeed={0.6} verticalSizing={2.2} horizontalSizing={0.8} flowStrength={0.9} fogIntensity={0.95} fogScale={1.0} horizontalBeamOffset={0.22} verticalBeamOffset={0.0} />
      </div>
      <div className="absolute inset-0 gradient-animated opacity-20" />

      <div className="container mx-auto max-w-7xl relative z-10">
        <Button onClick={() => navigate("/")} variant="ghost" className="mb-6"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Home</Button>

        <motion.div className="text-center mb-12" initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-5xl md:text-7xl font-bold glow-text-primary mb-4">All Participants</h1>
          <p className="text-lg text-muted-foreground">AARAMBHATHON <span className="text-primary font-semibold">2.0</span></p>
          <motion.div className="flex justify-center mt-4" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, delay: 0.3 }}>
            <div className="w-80 h-1 rounded-full bg-gradient-to-r from-primary via-accent to-secondary relative overflow-hidden">
              <motion.div className="absolute inset-0 w-1/3 bg-white/60 rounded-full blur-sm" animate={{ x: ["0%", "300%"] }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }} />
            </div>
          </motion.div>
          {filteredTeams && <p className="text-muted-foreground mt-4 text-lg">Showing <span className="text-primary font-bold">{filteredTeams.length}</span> teams</p>}
        </motion.div>

        <motion.div className="relative mb-10 max-w-xl mx-auto" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-primary h-5 w-5" />
          <Input placeholder="Search by Team ID or Name..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-12 h-12 text-base bg-card/60 backdrop-blur-sm border-primary/30 focus:border-primary glow-border-primary" />
        </motion.div>

        {isLoading ? (
          <div className="grid gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">{[...Array(9)].map((_, i) => <div key={i} className="h-[340px] rounded-2xl bg-card/30 animate-pulse mt-8" />)}</div>
        ) : isError ? (
          <div className="p-16 text-center bg-card/50 backdrop-blur-sm border border-primary/20 rounded-2xl max-w-xl mx-auto">
            <AlertTriangle className="h-14 w-14 text-primary mx-auto mb-4 opacity-70" />
            <p className="text-2xl font-bold text-foreground mb-2">Still loading results…</p>
            <p className="text-muted-foreground mb-6">Your connection seems slow. Tap below to load the results again.</p>
            <Button onClick={() => refetch()} disabled={isFetching} variant="hero">
              <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} /> {isFetching ? 'Retrying…' : 'Retry'}
            </Button>
          </div>
        ) : filteredTeams && filteredTeams.length > 0 ? (
          <div className="grid gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTeams.map((team, index) => {
              const { leader, members } = getMembers(team);
              const slots = [{ ...leader, isLeader: true }, ...Array(3).fill(null).map((_, i) => members[i] ? { ...members[i], isLeader: false } : null)];

              return (
                <motion.div key={team.team_id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.05, 1) }} whileHover={{ scale: 1.03, y: -5 }} className="group pt-8 cursor-pointer" onClick={() => setSelectedTeam(team)}>
                  <div className="glow-frame relative rounded-2xl overflow-visible">
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-20">
                      <div className="w-16 h-16 rounded-full border-2 border-primary/60 bg-[hsl(220,30%,10%)] flex items-center justify-center overflow-hidden shadow-[0_0_25px_hsl(195_80%_50%/0.4)]">
                        {team.team_logo_url ? <ResilientImage src={team.team_logo_url} alt={team.team_name} loading="lazy" decoding="async" width={64} height={64} className="w-full h-full object-cover" fallback={<span className="text-lg font-bold text-primary/80">{getInitials(team.team_name)}</span>} /> : <span className="text-lg font-bold text-primary/80">{getInitials(team.team_name)}</span>}
                      </div>
                    </div>
                    <div className="relative bg-[hsl(220,30%,8%)] rounded-2xl overflow-hidden h-[320px] flex flex-col">
                      <div className="px-5 pt-12 pb-5 flex flex-col flex-1">
                        <p className="text-center text-[10px] font-mono tracking-[0.2em] text-primary/50 mb-0.5">{team.team_id}</p>
                        <h3 className="text-center text-lg font-extrabold text-accent uppercase tracking-wide mb-3 line-clamp-1">{team.team_name}</h3>
                        <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-primary/30 to-transparent mb-4" />
                        <div className="grid grid-cols-2 gap-3 flex-1">
                          {slots.map((slot, idx) => (
                            <div key={idx} className="flex items-center gap-2 min-h-[44px]">
                              {slot ? (
                                <>
                                  <div className={`w-10 h-10 rounded-full border-2 ${slot.isLeader ? 'border-accent/60' : 'border-primary/40'} bg-[hsl(220,30%,12%)] flex items-center justify-center overflow-hidden shrink-0`}>
                                    {slot.photo_url ? <ResilientImage src={slot.photo_url} alt={slot.name} loading="lazy" decoding="async" width={40} height={40} className="w-full h-full object-cover" /> : <span className={`text-xs font-bold ${slot.isLeader ? 'text-accent/70' : 'text-primary/60'}`}>{getInitials(slot.name || '?')}</span>}
                                  </div>
                                  <p className={`text-xs font-semibold line-clamp-1 flex items-center gap-1 ${slot.isLeader ? 'text-accent' : 'text-primary'}`}>
                                    {slot.name}
                                  </p>
                                </>
                              ) : <div className="w-10 h-10 rounded-full border border-dashed border-muted-foreground/20 bg-transparent shrink-0" />}
                            </div>
                          ))}
                        </div>
                        {team.marks != null && (
                          <>
                            <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-primary/20 to-transparent mt-3 mb-2" />
                            <div className="flex items-center justify-center gap-1.5">
                              <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                              <span className="text-base font-bold text-accent">{team.marks}</span>
                              <span className="text-[10px] text-muted-foreground">marks</span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="p-16 text-center bg-card/50 backdrop-blur-sm border border-primary/20 rounded-2xl">
              <Users className="h-16 w-16 text-primary mx-auto mb-4 opacity-50" />
              <p className="text-2xl font-bold text-muted-foreground">{searchQuery ? "No teams found" : "Participants Coming Soon"}</p>
            </div>
          </motion.div>
        )}
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedTeam && (
          <>
            <motion.div key="overlay" initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} exit={{ opacity: 0 }} onClick={() => setSelectedTeam(null)} className="fixed inset-0 bg-black z-40" />
            <motion.div key="modal" initial={{ opacity: 0, y: 50, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: 0.95 }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="w-full max-w-2xl bg-card/95 backdrop-blur-lg border border-primary/30 rounded-2xl p-6 md:p-8 relative shadow-2xl max-h-[90vh] overflow-y-auto">
                <button onClick={() => setSelectedTeam(null)} className="absolute right-4 top-4 p-2 rounded-lg hover:bg-muted/20"><X className="w-5 h-5 text-muted-foreground" /></button>
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-full border-2 border-primary/60 bg-[hsl(220,30%,10%)] flex items-center justify-center overflow-hidden shrink-0">
                    {selectedTeam.team_logo_url ? <ResilientImage src={selectedTeam.team_logo_url} alt="" loading="lazy" decoding="async" width={64} height={64} className="w-full h-full object-cover" /> : <span className="text-lg font-bold text-primary/80">{getInitials(selectedTeam.team_name)}</span>}
                  </div>
                  <div>
                    <p className="text-xs font-mono text-primary/60">{selectedTeam.team_id}</p>
                    <h3 className="text-2xl font-extrabold text-accent">{selectedTeam.team_name}</h3>
                    {selectedTeam.marks != null && <p className="text-sm text-muted-foreground">Score: <span className="font-bold text-accent">{selectedTeam.marks}</span></p>}
                  </div>
                </div>
                <div className="space-y-4">
                  {getAllMembers(selectedTeam).map((member: any, idx: number) => (
                    <div key={idx} className={`p-4 rounded-xl border ${member.role === 'leader' ? 'border-accent/30 bg-accent/5' : 'border-primary/20 bg-primary/5'}`}>
                      <div className="flex items-start gap-4">
                        <div className={`w-14 h-14 rounded-full border-2 ${member.role === 'leader' ? 'border-accent/60' : 'border-primary/40'} bg-[hsl(220,30%,12%)] flex items-center justify-center overflow-hidden shrink-0`}>
                          {member.photo_url ? <ResilientImage src={member.photo_url} alt={member.name} loading="lazy" decoding="async" width={56} height={56} className="w-full h-full object-cover" /> : <span className={`text-sm font-bold ${member.role === 'leader' ? 'text-accent/70' : 'text-primary/60'}`}>{getInitials(member.name || '?')}</span>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className={`font-bold ${member.role === 'leader' ? 'text-accent' : 'text-primary'}`}>{member.name}</h4>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full ${member.role === 'leader' ? 'bg-accent/20 text-accent' : 'bg-primary/20 text-primary'}`}>{member.role === 'leader' ? 'Leader' : 'Member'}</span>
                          </div>
                          {/* Contact details (phone/email) are intentionally never shown publicly —
                              the privacy-safe view does not even send them to the browser. */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-muted-foreground">
                            {member.roll && <p className="flex items-center gap-1"><Hash className="w-3 h-3" /> {member.roll}</p>}
                            {member.course && <p className="flex items-center gap-1"><GraduationCap className="w-3 h-3" /> {member.course}</p>}
                            {member.branch && <p className="flex items-center gap-1"><GraduationCap className="w-3 h-3" /> {member.branch}</p>}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {selectedTeam.marks != null && (
                  <div className="mt-6 p-4 rounded-xl border border-primary/20 bg-primary/5">
                    <h4 className="font-bold text-accent mb-3 flex items-center gap-2">
                      <Star className="h-4 w-4 fill-accent text-accent" /> Evaluation Breakdown
                    </h4>
                    {marksLoading ? (
                      <div className="space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="h-8 rounded bg-muted/30 animate-pulse" />)}</div>
                    ) : marksDetail?.criteria?.length ? (
                      <div className="space-y-2.5">
                        {marksDetail.criteria.map((c: any, i: number) => (
                          <div key={i}>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-muted-foreground">{c.name}</span>
                              <span className="font-semibold text-primary">{c.marks}<span className="text-muted-foreground">/{c.max_marks}</span></span>
                            </div>
                            <div className="h-1.5 rounded-full bg-muted/30 overflow-hidden">
                              <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${Math.min(100, (Number(c.marks) / Number(c.max_marks || 100)) * 100)}%` }} />
                            </div>
                            {c.remarks && <p className="text-[11px] text-muted-foreground/80 mt-1 italic">“{c.remarks}”</p>}
                          </div>
                        ))}
                        <div className="flex justify-between items-center pt-2 mt-1 border-t border-primary/20">
                          <span className="text-sm font-bold">Total</span>
                          <span className="text-lg font-extrabold text-accent">{marksDetail.total}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Total score</span>
                        <span className="text-lg font-extrabold text-accent">{selectedTeam.marks}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Participants;
