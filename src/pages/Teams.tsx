import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, MapPin, Trophy } from "lucide-react";
import LaserFlow from "@/components/LaserFlow";
import ResilientImage from "@/components/ResilientImage";

const Teams = () => {
  const [teams, setTeams] = useState<any[]>([]);

  useEffect(() => {
    fetchTeams();
  }, []);

  // Fetch once via the privacy-safe public view (only rendered columns).
  const fetchTeams = async () => {
    const data = await snapshotRows<any>("public_teams", async () => ((await supabase
      .from("public_teams" as any)
      .select("team_id, team_name, team_logo_url, team_leader, team_members, marks, room_number, is_winner, winner_rank")
      .order("team_id", { ascending: true })).data || []) as any[]);
    if (data) setTeams(data as any[]);
  };

  return (
    <div className="min-h-screen py-20 px-4 relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none" style={{ mixBlendMode: 'screen', opacity: 0.95, zIndex: 0 }}>
        <LaserFlow
          color="#4eb8ff"
          wispDensity={3.5}
          wispIntensity={10}
          wispSpeed={25}
          flowSpeed={0.6}
          verticalSizing={2.2}
          horizontalSizing={0.8}
          flowStrength={0.9}
          fogIntensity={0.95}
          fogScale={1.0}
          horizontalBeamOffset={0.22}
          verticalBeamOffset={0.0}
        />
      </div>

      <div className="absolute inset-0 gradient-animated opacity-20" />
      
      <div className="container mx-auto relative z-10">
        <motion.h2 
          className="text-4xl md:text-5xl font-bold text-center mb-6 glow-text-primary"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          Participating Teams
        </motion.h2>
        
        <motion.p
          className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
        >
          Meet all the talented teams competing in Aarambhathon 2025
        </motion.p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teams.map((team, idx) => (
            <motion.div
              key={team.team_id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.05 }}
            >
              <Card className="group relative overflow-hidden p-6 bg-gradient-to-br from-card/80 to-card/40 backdrop-blur-md border-2 border-primary/20 hover:border-primary/60 transition-all duration-300 hover:shadow-2xl hover:shadow-primary/30 hover:scale-[1.02]">
                {/* Animated gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                
                {/* Winner ribbon */}
                {team.is_winner && (
                  <div className="absolute top-0 right-0 bg-gradient-to-br from-primary to-primary/80 text-primary-foreground px-4 py-1 rounded-bl-lg shadow-lg">
                    <div className="flex items-center gap-1 text-sm font-bold">
                      <Trophy className="w-4 h-4" />
                      Rank {team.winner_rank}
                    </div>
                  </div>
                )}

                <div className="relative z-10">
                  {team.team_logo_url && (
                    <ResilientImage src={team.team_logo_url} alt={`${team.team_name} logo`} loading="lazy" className="mb-4 h-16 w-16 rounded-lg border border-border object-cover" />
                  )}
                  <div className="mb-4">
                    <Badge variant="secondary" className="font-mono text-xs px-3 py-1 bg-primary/10 border border-primary/30">
                      {team.team_id}
                    </Badge>
                    <h3 className="text-2xl font-bold mt-3 mb-2 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                      {team.team_name}
                    </h3>
                  </div>

                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-background/50 border border-primary/10">
                      <p className="text-xs text-muted-foreground mb-1 font-semibold uppercase tracking-wide">Team Leader</p>
                      <p className="font-bold text-foreground">{team.team_leader}</p>
                    </div>

                    {team.team_members && team.team_members.length > 0 && (
                      <div className="p-3 rounded-lg bg-background/50 border border-primary/10">
                        <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1 font-semibold uppercase tracking-wide">
                          <Users className="w-3 h-3" />
                          Team Members ({team.team_members.length})
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {team.team_members.map((member: string, i: number) => (
                            <Badge key={i} variant="outline" className="text-xs bg-accent/50 hover:bg-accent">
                              {member}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      {team.room_number && (
                        <div className="flex-1 p-3 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-primary" />
                            <div>
                              <p className="text-xs text-muted-foreground">Room</p>
                              <p className="font-bold text-primary">{team.room_number}</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {team.marks !== null && team.marks !== undefined && (
                        <div className="flex-1 p-3 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Score</p>
                            <p className="text-2xl font-bold text-primary">{team.marks}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>

        {teams.length === 0 && (
          <p className="text-center text-muted-foreground py-12">
            No teams registered yet
          </p>
        )}
      </div>

      <motion.div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-primary/10 rounded-full blur-3xl"
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.3, 0.5, 0.3],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
    </div>
  );
};

export default Teams;
