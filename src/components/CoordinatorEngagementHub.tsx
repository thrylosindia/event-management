import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { BellRing, Users, MessageSquare, Vote, Images, Trash2, CheckCircle2 } from "lucide-react";

const CoordinatorEngagementHub = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [surveys, setSurveys] = useState<any[]>([]);
  const [votes, setVotes] = useState<any[]>([]);
  const [gallery, setGallery] = useState<any[]>([]);
  const [notificationForm, setNotificationForm] = useState({ title: "", message: "", cta_label: "", cta_url: "", priority: "normal" });
  const [surveyForm, setSurveyForm] = useState({ question: "", options: "" });

  const fetchAll = async () => {
    const [notificationsRes, postsRes, requestsRes, messagesRes, surveysRes, votesRes, galleryRes] = await Promise.all([
      supabase.from("site_notifications" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("team_finder_posts" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("team_finder_requests" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("community_messages" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("surveys" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("survey_votes" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("gallery_images").select("*").order("display_order"),
    ]);

    setNotifications(notificationsRes.data || []);
    setPosts(postsRes.data || []);
    setRequests(requestsRes.data || []);
    setMessages(messagesRes.data || []);
    setSurveys(surveysRes.data || []);
    setVotes(votesRes.data || []);
    setGallery(galleryRes.data || []);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const requestCounts = useMemo(() => {
    return requests.reduce((acc: Record<string, number>, item: any) => {
      acc[item.post_id] = (acc[item.post_id] || 0) + 1;
      return acc;
    }, {});
  }, [requests]);

  const voteSummary = useMemo(() => {
    return votes.reduce((acc: Record<string, Record<string, number>>, item: any) => {
      if (!acc[item.survey_id]) acc[item.survey_id] = {};
      acc[item.survey_id][item.selected_option] = (acc[item.survey_id][item.selected_option] || 0) + 1;
      return acc;
    }, {});
  }, [votes]);

  const saveNotification = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.from("site_notifications" as any).insert({
        title: notificationForm.title,
        message: notificationForm.message,
        cta_label: notificationForm.cta_label || null,
        cta_url: notificationForm.cta_url || null,
        priority: notificationForm.priority,
        active: true,
      });
      if (error) throw error;
      setNotificationForm({ title: "", message: "", cta_label: "", cta_url: "", priority: "normal" });
      toast({ title: "Notification created" });
      fetchAll();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const saveSurvey = async () => {
    const options = surveyForm.options.split(",").map((item) => item.trim()).filter(Boolean);
    if (!surveyForm.question.trim() || options.length < 2) {
      toast({ title: "Need more data", description: "Add a question and at least two options.", variant: "destructive" });
      return;
    }

    try {
      const { error } = await supabase.from("surveys" as any).insert({ question: surveyForm.question, options, active: true });
      if (error) throw error;
      setSurveyForm({ question: "", options: "" });
      toast({ title: "Survey created" });
      fetchAll();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: "Notifications", value: notifications.length, icon: BellRing, tone: "text-primary" },
          { label: "Finder Posts", value: posts.length, icon: Users, tone: "text-secondary" },
          { label: "Requests", value: requests.length, icon: CheckCircle2, tone: "text-accent" },
          { label: "Forum Posts", value: messages.length, icon: MessageSquare, tone: "text-primary" },
          { label: "Poll Votes", value: votes.length, icon: Vote, tone: "text-secondary" },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <Icon className={`h-4 w-4 ${stat.tone}`} />
                <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Live</span>
              </div>
              <p className={`text-3xl font-black ${stat.tone}`}>{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="space-y-4 p-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-primary">Push Notifications</p>
            <h3 className="text-2xl font-bold">Homepage banner alerts</h3>
          </div>
          <Input placeholder="Title" value={notificationForm.title} onChange={(e) => setNotificationForm({ ...notificationForm, title: e.target.value })} />
          <Textarea placeholder="Message" rows={4} value={notificationForm.message} onChange={(e) => setNotificationForm({ ...notificationForm, message: e.target.value })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input placeholder="CTA label" value={notificationForm.cta_label} onChange={(e) => setNotificationForm({ ...notificationForm, cta_label: e.target.value })} />
            <Input placeholder="CTA URL" value={notificationForm.cta_url} onChange={(e) => setNotificationForm({ ...notificationForm, cta_url: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <Input placeholder="Priority" value={notificationForm.priority} onChange={(e) => setNotificationForm({ ...notificationForm, priority: e.target.value })} />
            <Button onClick={saveNotification} disabled={loading}>Create Notification</Button>
          </div>
          <div className="space-y-3 pt-2">
            {notifications.map((item) => (
              <div key={item.id} className="rounded-2xl border border-border p-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.priority}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={async () => {
                      await supabase.from("site_notifications" as any).update({ active: !item.active }).eq("id", item.id);
                      fetchAll();
                    }}>{item.active ? "Disable" : "Enable"}</Button>
                    <Button size="sm" variant="destructive" onClick={async () => {
                      await supabase.from("site_notifications" as any).delete().eq("id", item.id);
                      fetchAll();
                    }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{item.message}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-secondary">Survey Manager</p>
            <h3 className="text-2xl font-bold">Create and track community polls</h3>
          </div>
          <Input placeholder="Poll question" value={surveyForm.question} onChange={(e) => setSurveyForm({ ...surveyForm, question: e.target.value })} />
          <Textarea placeholder="Options separated by commas" rows={4} value={surveyForm.options} onChange={(e) => setSurveyForm({ ...surveyForm, options: e.target.value })} />
          <Button onClick={saveSurvey}>Create Poll</Button>
          <div className="space-y-3 pt-2">
            {surveys.map((survey) => {
              const options = Array.isArray(survey.options) ? survey.options : [];
              const summary = voteSummary[survey.id] || {};
              const totalVotes = Object.values(summary).reduce<number>((acc, n) => acc + Number(n), 0);

              return (
                <div key={survey.id} className="rounded-2xl border border-border p-4">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold">{survey.question}</p>
                      <p className="text-xs text-muted-foreground">{totalVotes} votes</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={async () => {
                        await supabase.from("surveys" as any).update({ active: !survey.active }).eq("id", survey.id);
                        fetchAll();
                      }}>{survey.active ? "Close" : "Reopen"}</Button>
                      <Button size="sm" variant="destructive" onClick={async () => {
                        await supabase.from("surveys" as any).delete().eq("id", survey.id);
                        fetchAll();
                      }}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {options.map((option: string) => {
                      const optionVotes = Number(summary[option] || 0);
                      const width = Math.min((optionVotes / Math.max(totalVotes, 1)) * 100, 100);

                      return (
                        <div key={option}>
                          <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                            <span>{option}</span>
                            <span>{optionVotes}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="space-y-4 p-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-accent">Team Finder</p>
            <h3 className="text-2xl font-bold">Moderate solo builder posts</h3>
          </div>
          <div className="space-y-3">
            {posts.map((post) => (
              <div key={post.id} className="rounded-2xl border border-border p-4">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">{post.full_name}</p>
                    <p className="text-xs text-muted-foreground">{post.email} • {(post.skills || []).join(", ")}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{requestCounts[post.id] || 0} requests</Badge>
                    <Button size="sm" variant="outline" onClick={async () => {
                      await supabase.from("team_finder_posts" as any).update({ status: post.status === "open" ? "closed" : "open" }).eq("id", post.id);
                      fetchAll();
                    }}>{post.status === "open" ? "Close" : "Open"}</Button>
                    <Button size="sm" variant="destructive" onClick={async () => {
                      await supabase.from("team_finder_posts" as any).delete().eq("id", post.id);
                      fetchAll();
                    }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{post.looking_for || "Flexible teammate search"}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-primary">Match Requests</p>
            <h3 className="text-2xl font-bold">Review incoming collaboration interest</h3>
          </div>
          <div className="space-y-3">
            {requests.map((request) => {
              const targetPost = posts.find((post) => post.id === request.post_id);
              return (
                <div key={request.id} className="rounded-2xl border border-border p-4">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold">{request.requester_name}</p>
                      <p className="text-xs text-muted-foreground">For: {targetPost?.full_name || "Unknown post"}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={async () => {
                        await supabase.from("team_finder_requests" as any).update({ status: "accepted" }).eq("id", request.id);
                        fetchAll();
                      }}>Accept</Button>
                      <Button size="sm" variant="outline" onClick={async () => {
                        await supabase.from("team_finder_requests" as any).update({ status: "rejected" }).eq("id", request.id);
                        fetchAll();
                      }}>Reject</Button>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{request.requester_email}</p>
                  <p className="mt-2 text-sm text-foreground/85">{request.message || "No message provided."}</p>
                  <p className="mt-2 text-xs text-muted-foreground">Skills: {(request.requester_skills || []).join(", ") || "—"}</p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="space-y-4 p-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-secondary">Discussion Forum</p>
            <h3 className="text-2xl font-bold">Feature or remove community posts</h3>
          </div>
          <div className="space-y-3">
            {messages.map((item) => (
              <div key={item.id} className="rounded-2xl border border-border p-4">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.topic || "General"}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={async () => {
                      await supabase.from("community_messages" as any).update({ featured: !item.featured }).eq("id", item.id);
                      fetchAll();
                    }}>{item.featured ? "Unfeature" : "Feature"}</Button>
                    <Button size="sm" variant="destructive" onClick={async () => {
                      await supabase.from("community_messages" as any).delete().eq("id", item.id);
                      fetchAll();
                    }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                <p className="text-sm text-foreground/85">{item.message}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-accent">Gallery Manager Upgrade</p>
            <h3 className="text-2xl font-bold">Edit metadata, order and featured state</h3>
          </div>
          <div className="space-y-4">
            {gallery.map((image) => (
              <div key={image.id} className="rounded-2xl border border-border p-4">
                <div className="mb-4 flex gap-4">
                  <img src={image.image_url} alt={image.title || "Gallery image"} className="h-20 w-20 rounded-xl object-cover" />
                  <div className="grid flex-1 gap-3 sm:grid-cols-2">
                    <Input defaultValue={image.title || ""} id={`gallery-title-${image.id}`} placeholder="Title" />
                    <Input defaultValue={image.category || "event"} id={`gallery-category-${image.id}`} placeholder="Category" />
                    <Input defaultValue={image.display_order ?? 0} id={`gallery-order-${image.id}`} type="number" placeholder="Display order" />
                    <label className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm text-muted-foreground">
                      <input defaultChecked={image.featured} id={`gallery-featured-${image.id}`} type="checkbox" /> Featured
                    </label>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button className="flex-1" onClick={async () => {
                    const title = (document.getElementById(`gallery-title-${image.id}`) as HTMLInputElement).value;
                    const category = (document.getElementById(`gallery-category-${image.id}`) as HTMLInputElement).value;
                    const display_order = Number((document.getElementById(`gallery-order-${image.id}`) as HTMLInputElement).value || 0);
                    const featured = (document.getElementById(`gallery-featured-${image.id}`) as HTMLInputElement).checked;
                    await supabase.from("gallery_images").update({ title, category, display_order, featured }).eq("id", image.id);
                    fetchAll();
                  }}>Save Metadata</Button>
                  <Button className="flex-1" variant="destructive" onClick={async () => {
                    await supabase.from("gallery_images").delete().eq("id", image.id);
                    fetchAll();
                  }}>
                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            <Images className="mb-2 h-4 w-4 text-primary" />
            Use display order to control the public marquee sequence and featured state to prioritize standout moments.
          </div>
        </Card>
      </div>
    </div>
  );
};

export default CoordinatorEngagementHub;
