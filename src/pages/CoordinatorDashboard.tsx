import TeamFullEditor from "@/components/TeamFullEditor";
import SubmissionDelete from '@/components/SubmissionDelete';
import TeamEditHistory from "@/components/TeamEditHistory";
import TeamQuickSearch from "@/components/TeamQuickSearch";
import PublishSiteCopy from "@/components/PublishSiteCopy";
import { matchesTeamSearch } from "@/lib/team-search";
import FoodCoupons from "@/components/FoodCoupons";
import ParticipantMailLookup from '@/components/ParticipantMailLookup';
import { sendParticipantNotice } from '@/lib/participant-notice';
import { inviteVolunteer } from '@/lib/volunteer-invite';
import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { csvCell } from "@/lib/csv-safe";
import FeatureControlPanel from "@/components/FeatureControlPanel";
import CoordinatorTools from "@/components/CoordinatorTools";
import ActivityLog from "@/components/ActivityLog";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Trash2,
  LogOut,
  UserCog,
  Edit,
  FileDown,
  UploadCloud,
  RefreshCw,
  ImagePlus,
  Eye,
  X,
  QrCode,
  ClipboardList,
  Mail,
  Send,
  BarChart3,
  MessageSquare,
  Star,
  Users,
  ScanLine,
  Search,
  FileText,
  Palette,
  Handshake,
  Megaphone,
  Scale,
  UsersRound,
  Award,
  Coffee,
  Sparkles,
  Images,
  Zap,
  FolderOpen,
  ShieldCheck,
  History,
  Menu,
  Camera,
  CheckCircle2,
  MapPin,
  Radio,
} from "lucide-react";
import WinnerImageUpload from "@/components/WinnerImageUpload";
import CoordinatorEngagementHub from "@/components/CoordinatorEngagementHub";
import CertificateManager from "@/components/CertificateManager";
import { fileViewUrl } from "@/lib/file-link";
import ResilientImage from "@/components/ResilientImage";
import ParticipantLookup from "@/components/ParticipantLookup";
import PresentationManagement from "@/components/PresentationManagement";
import ResultsMailer from "@/components/ResultsMailer";
import OtpCountdown from "@/components/OtpCountdown";
import { useOtpTimer } from "@/hooks/use-otp-timer";

import ResourceCardsManager from "@/components/ResourceCardsManager";
import RegistrationControl from "@/components/RegistrationControl";
import TeamEditorControl from "@/components/TeamEditorControl";
import CourseManager from "@/components/CourseManager";
import SubmissionControl from "@/components/SubmissionControl";
import TeamManagerAccess from "@/components/TeamManagerAccess";
import SystemReset from "@/components/SystemReset";
import MarksheetTable from "@/components/MarksheetTable";
import CertificateQrGenerator from "@/components/CertificateQrGenerator";
import { Table2, Wallet as Wallet, DoorOpen as DoorOpen, Trophy as Trophy } from "lucide-react";

import { motion, AnimatePresence } from "framer-motion";
import { uploadToStorage } from "@/lib/telegram-upload";
import { exportTeamsPdf } from "@/lib/marksheet-pdf";
import QrCameraScanner from "@/components/QrCameraScanner";
import aarambhLogo from "@/assets/aarambhathon-logo.png";
import { BROADCAST_ROLES } from "@/lib/broadcast";
import BroadcastCameraManager from "@/components/BroadcastCameraManager";
import EvaluationCorrections from "@/components/EvaluationCorrections";
import PaymentVerification from "@/components/PaymentVerification";
import CoordinatorsManager from "@/components/CoordinatorsManager";
import RoomAllocation from "@/components/RoomAllocation";
import WinnersDeclare from "@/components/WinnersDeclare";
import JudgePanelAdmin from "@/components/JudgePanelAdmin";
import AnnouncementsManager from "@/components/AnnouncementsManager";
import BulkCsvMailer from "@/components/BulkCsvMailer";
import EmailCampaigns from "@/components/EmailCampaigns";
import ManualMailQueue from "@/components/ManualMailQueue";
import MemberHub from "@/components/MemberHub";
import AttendanceSlots from "@/components/AttendanceSlots";
import { enqueueMail } from "@/lib/mail-queue";
import { needsFollowUp, type TeamFollowUp } from "@/lib/team-follow-up";

export interface CoordinatorDashboardProps {
  /** Which portal is rendering the console. */
  portal?: "coordinator" | "team-manager";
  /** When provided, only these section keys render (team manager grants). */
  allowedSections?: string[];
  /** Where to bounce unauthenticated users. */
  loginPath?: string;
  /** Header label. */
  title?: string;
  /** Header badge. */
  badge?: string;
}

// Supports both the current structured JSON format and legacy newline-separated statements.
const parseThemeStatements = (
  raw?: string | null,
): Array<{ title: string; description: string; expectedDirection: string }> => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed))
      return parsed
        .filter((x: any) => x && typeof x === "object")
        .slice(0, 3)
        .map((x: any, i: number) => ({
          title: String(x.title ?? `Problem Statement ${i + 1}`),
          description: String(x.description ?? ""),
          expectedDirection: String(x.expectedDirection ?? x.expected_direction ?? ""),
        }));
  } catch {
    /* legacy text format */
  }
  return raw
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(0, 3)
    .map((line, i) => ({ title: `Problem Statement ${i + 1}`, description: line, expectedDirection: "" }));
};
const CoordinatorDashboard = ({
  portal = "coordinator",
  allowedSections,
  loginPath = "/coordinator-login",
  title = "Coordinator",
  badge = "ADMIN",
}: CoordinatorDashboardProps = {}) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [teams, setTeams] = useState<any[]>([]);
  const [themes, setThemes] = useState<any[]>([]);
  const [contactMessages, setContactMessages] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certTeamId, setCertTeamId] = useState("");
  const [certPasscodeInput, setCertPasscodeInput] = useState("");
  const [mentors, setMentors] = useState<any[]>([]);
  const [judges, setJudges] = useState<any[]>([]);
  const [editingTheme, setEditingTheme] = useState<string | null>(null);
  const [editingAnnouncement, setEditingAnnouncement] = useState<string | null>(null);
  const [refreshments, setRefreshments] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [teamSearch, setTeamSearch] = useState("");
  const [followUp, setFollowUp] = useState<TeamFollowUp>("all");
  const [authorized, setAuthorized] = useState(false);
  const [certSearch, setCertSearch] = useState("");
  const [sponsors, setSponsors] = useState<any[]>([]);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailContent, setEmailContent] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set());
  const [selectedTeamView, setSelectedTeamView] = useState<any>(null);
  const [attendanceSessions, setAttendanceSessions] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [highlights, setHighlights] = useState<any[]>([]);
  const [editingHighlight, setEditingHighlight] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<any[]>([]);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [marksSearch, setMarksSearch] = useState("");
  const [feedbackData, setFeedbackData] = useState<any[]>([]);
  const [emailAuditRows, setEmailAuditRows] = useState<any[]>([]);
  const [bulkSending, setBulkSending] = useState(false);
  const [staff, setStaff] = useState<any[]>([]);
  const [staffEmail, setStaffEmail] = useState("");
  const [staffLabel, setStaffLabel] = useState("");
  const [staffLoading, setStaffLoading] = useState(false);
  const [memberCreds, setMemberCreds] = useState<any[]>([]);
  const [qrSending, setQrSending] = useState(false);
  const [qrOtpStep, setQrOtpStep] = useState<"idle" | "otp">("idle");
  const qrTimer = useOtpTimer("coordinator-qr");
  const [qrOtpBusy, setQrOtpBusy] = useState(false);
  const [qrOtp, setQrOtp] = useState("");
  const [qrOtpEmail, setQrOtpEmail] = useState("");
  const [qrSearch, setQrSearch] = useState("");
  const [teamSubmissions, setTeamSubmissions] = useState<any[]>([]);
  const [roomsList, setRoomsList] = useState<any[]>([]);
  const [roomName, setRoomName] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [qrAuditLog, setQrAuditLog] = useState<any[]>([]);
  const [qrConfirmOpen, setQrConfirmOpen] = useState(false);
  const [qrLastRun, setQrLastRun] = useState<{
    regenerated: number;
    sent: number;
    failed: number;
    operator: string;
  } | null>(null);
  const [resultsReleased, setResultsReleased] = useState<boolean | null>(null);
  const [resultsMeta, setResultsMeta] = useState<any>(null);
  const [relOtpStep, setRelOtpStep] = useState<"idle" | "otp">("idle");
  const [relOtp, setRelOtp] = useState("");
  const [relBusy, setRelBusy] = useState(false);
  const relTimer = useOtpTimer("coordinator-release");
  const [relPendingAction, setRelPendingAction] = useState<boolean>(true);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("teams");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Coordinator attendance scanner: a room must be entered before camera scanning or manual check-in.
  const [attendanceRoom, setAttendanceRoom] = useState("");
  const [attendanceScanning, setAttendanceScanning] = useState(false);
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [attendanceResult, setAttendanceResult] = useState<any>(null);
  const attendanceLastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const [teamForm, setTeamForm] = useState({
    team_id: "",
    team_name: "",
    team_leader: "",
    team_members: [""],
    is_winner: false,
    winner_rank: null as number | null,
    marks: null as number | null,
    room_number: "",
  });
  const [editingTeam, setEditingTeam] = useState<string | null>(null);

  useEffect(() => {
    void checkAuth();
  }, []);

  useEffect(() => {
    if (!authorized) return;
    // Keep private data in memory only and load it when its section opens.
    const sections: Record<string, (() => unknown)[]> = {
      teams: [fetchTeams, fetchSubmissions],
      payments: [fetchTeams],
      rooms: [fetchTeams],
      winners: [fetchTeams],
      attendance: [fetchTeams, fetchAttendance, fetchStaff, fetchMemberCreds, fetchRooms, fetchQrAudit],
      lookup: [fetchTeams, fetchMemberCreds],
      submissions: [fetchTeams, fetchSubmissions, fetchMemberCreds],
      presentation: [fetchTeams, fetchResultsStatus],
      marksheet: [fetchTeams],
      themes: [fetchThemes],
      sponsors: [fetchSponsors],
      announcements: [fetchAnnouncements],
      judges: [fetchJudges],
      mentors: [fetchMentors],
      certs: [fetchTeams, fetchMemberCreds],
      refreshments: [fetchRefreshments, fetchOrders],
      emails: [fetchTeams],
      audit: [fetchAudit],
      highlights: [fetchHighlights],
      gallery: [fetchGallery],
      messages: [fetchContactMessages],
      analytics: [fetchTeams, fetchAttendance, fetchOrders, fetchFeedback, fetchContactMessages, fetchSubmissions],
      feedback: [fetchFeedback],
      admin: [fetchStaff],
    };
    for (const load of sections[activeTab] || []) void load();
  }, [authorized, activeTab]);

  const fetchAudit = async () => {
    const { data } = await supabase
      .from("staff_audit" as any)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);
    if (data) setAuditLogs(data as any[]);
  };

  const fetchSubmissions = async () => {
    const { data } = await supabase
      .from("team_submissions" as any)
      .select("*")
      .order("uploaded_at", { ascending: false });
    if (data) setTeamSubmissions(data as any[]);
  };

  const fetchRooms = async () => {
    const { data } = await supabase
      .from("attendance_rooms" as any)
      .select("*")
      .order("name");
    if (data) setRoomsList(data as any[]);
  };

  const addRoom = async () => {
    if (!roomName.trim()) return;
    const { error } = await supabase.from("attendance_rooms" as any).insert({ name: roomName.trim() });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    setRoomName("");
    fetchRooms();
    toast({ title: "Room added", description: "Available in the attendance scanner." });
  };

  const removeRoom = async (id: string) => {
    const { error } = await supabase
      .from("attendance_rooms" as any)
      .delete()
      .eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    fetchRooms();
  };

  const overrideAttendance = async (memberId: string, isPresent: boolean, room?: string | null) => {
    const { data, error } = await supabase.rpc(
      "mark_member_attendance" as any,
      {
        _member_id: memberId,
        _is_present: isPresent,
        _room: room || null,
      } as any,
    );
    if (error || !(data as any)?.success) {
      toast({
        title: "Error",
        description: error?.message || (data as any)?.error || "Failed",
        variant: "destructive",
      });
      return;
    }
    toast({
      title: "Attendance updated",
      description: `${(data as any).member_name} marked ${isPresent ? "Present" : "Absent"}`,
    });
    fetchAttendance();
  };

  const markAttendanceFromScan = async (code: string) => {
    const clean = String(code || "").trim();
    const room = attendanceRoom.trim();

    if (!room) {
      setAttendanceScanning(false);
      toast({
        title: "Room number required",
        description: "Enter the room number before scanning a participant.",
        variant: "destructive",
      });
      return;
    }

    if (!clean || attendanceBusy) return;

    const now = Date.now();
    if (attendanceLastScanRef.current.code === clean && now - attendanceLastScanRef.current.at < 3000) {
      return;
    }
    attendanceLastScanRef.current = { code: clean, at: now };

    setAttendanceBusy(true);

    try {
      let memberId = clean;
      const match = clean.match(/[?&](?:id|member_id)=([^&]+)/i);
      if (match) memberId = decodeURIComponent(match[1]);

      const { data, error } = await supabase.rpc(
        "mark_member_attendance" as any,
        {
          _member_id: memberId,
          _is_present: true,
          _room: room,
        } as any,
      );

      if (error) throw error;

      const result = data as any;
      if (!result?.success) {
        throw new Error(result?.error || "Participant QR could not be verified.");
      }

      setAttendanceResult(result);
      toast({
        title: "Attendance marked",
        description: `${result.member_name || "Participant"} is present in Room ${room}.`,
      });
      fetchAttendance();
    } catch (error: any) {
      toast({
        title: "Scan failed",
        description: error?.message || "Unable to mark attendance.",
        variant: "destructive",
      });
    } finally {
      setAttendanceBusy(false);
    }
  };

  const startAttendanceScanner = () => {
    if (!attendanceRoom.trim()) {
      toast({
        title: "Room number required",
        description: "Enter the room number first. Scanning is locked until a room is provided.",
        variant: "destructive",
      });
      return;
    }

    setAttendanceResult(null);
    setAttendanceScanning(true);
  };

  const fetchFeedback = async () => {
    const { data } = await supabase
      .from("feedback" as any)
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setFeedbackData(data);
  };

  const fetchGallery = async () => {
    const { data } = await supabase.from("gallery_images").select("*").order("display_order");
    if (data) setGalleryImages(data);
  };

  const fetchContactMessages = async () => {
    const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false });
    if (data) setContactMessages(data);
  };

  const sendContactReply = async (msg: any) => {
    const reply = (replyDrafts[msg.id] || "").trim();
    if (!reply) return;
    setReplyingId(msg.id);
    try {
      const { data, error } = await supabase.functions.invoke("send-email", {
        body: {
          type: "contact_reply",
          to_email: msg.email,
          to_name: msg.name,
          data: { name: msg.name, reply, original_message: msg.message, subject: `Re: your message to AARAMBHATHON` },
        },
      });
      if (error || (data as any)?.error) throw new Error((data as any)?.error || error?.message);
      await supabase
        .from("contact_messages")
        .update({ reply, replied_at: new Date().toISOString(), replied_by: adminEmail || "Coordinator" })
        .eq("id", msg.id);
      toast({ title: "Reply sent", description: `Emailed ${msg.email} from support@aarambhathon.in` });
      setReplyDrafts((d) => ({ ...d, [msg.id]: "" }));
      fetchContactMessages();
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Failed to send reply", variant: "destructive" });
    } finally {
      setReplyingId(null);
    }
  };
  const fetchAnnouncements = async () => {
    const { data } = await supabase.from("announcements").select("*").order("display_order");
    if (data) setAnnouncements(data);
  };
  const fetchAttendance = async () => {
    const { data: sessions } = await supabase
      .from("attendance_sessions")
      .select("*")
      .order("created_at", { ascending: false });
    if (sessions) setAttendanceSessions(sessions);
    const { data: records } = await supabase
      .from("attendance_records")
      .select("*")
      .order("marked_at", { ascending: false });
    if (records) setAttendanceRecords(records);
  };

  const checkAuth = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      navigate(loginPath);
      return;
    }
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleData) {
      await supabase.auth.signOut();
      navigate("/not-found", { replace: true });
      return;
    }
    setAuthorized(true);
  };

  const fetchTeams = async () => {
    const { data } = await supabase.from("teams").select("*").order("created_at", { ascending: false });
    if (data) setTeams(data);
  };
  const fetchThemes = async () => {
    const { data } = await supabase.from("hackathon_themes").select("*").order("display_order");
    if (data) setThemes(data);
  };
  const fetchJudges = async () => {
    const { data } = await supabase.from("judges").select("*").order("display_order");
    if (data) setJudges(data);
  };
  const fetchMentors = async () => {
    const { data } = await supabase.from("mentors").select("*").order("display_order");
    if (data) setMentors(data);
  };
  const fetchRefreshments = async () => {
    const { data } = await supabase.from("refreshments").select("*").order("display_order");
    if (data) setRefreshments(data);
  };
  const fetchOrders = async () => {
    const { data } = await supabase.from("refreshment_orders").select("*").order("created_at", { ascending: false });
    if (data) setOrders(data);
  };
  const fetchSponsors = async () => {
    const { data } = await supabase.from("sponsors").select("*").order("display_order");
    if (data) setSponsors(data);
  };
  const fetchHighlights = async () => {
    const { data } = await supabase.from("highlights").select("*").order("display_order");
    if (data) setHighlights(data);
  };

  const handleUploadCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certTeamId.trim()) {
      toast({ title: "Error", description: "Please enter a Team ID", variant: "destructive" });
      return;
    }
    if (!certFile) {
      toast({ title: "Error", description: "Please select a PDF file", variant: "destructive" });
      return;
    }
    const passcode =
      certPasscodeInput.trim() ||
      Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[n % 31]).join(
        "",
      );
    setLoading(true);
    try {
      const certUrl = await uploadToStorage(certFile, `certificates/${certTeamId.trim()}`);
      const { error: updateError } = await supabase
        .from("teams")
        .update({ certificate_url: certUrl, passcode })
        .eq("team_id", certTeamId.trim());
      if (updateError) throw updateError;
      toast({ title: "Success", description: `Certificate uploaded for ${certTeamId.trim()}` });
      setCertFile(null);
      setCertTeamId("");
      setCertPasscodeInput("");
      fetchTeams();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRegeneratePasscode = async (teamId: string) => {
    if (!(await confirmDialog(`Regenerate passcode for ${teamId}?`))) return;
    const newPass = Array.from(
      crypto.getRandomValues(new Uint32Array(10)),
      (n) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[n % 31],
    ).join("");
    const { error } = await supabase.from("teams").update({ passcode: newPass }).eq("team_id", teamId);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: `New passcode: ${newPass}` });
      fetchTeams();
    }
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.from("teams").insert({
        team_id: teamForm.team_id,
        team_name: teamForm.team_name,
        team_leader: teamForm.team_leader,
        team_members: teamForm.team_members.filter((m) => m.trim()),
        is_winner: teamForm.is_winner,
        winner_rank: teamForm.winner_rank,
        marks: teamForm.marks,
        room_number: teamForm.room_number.trim() || null,
      });
      if (error) throw error;
      toast({ title: "Success", description: "Team added" });
      setTeamForm({
        team_id: "",
        team_name: "",
        team_leader: "",
        team_members: [""],
        is_winner: false,
        winner_rank: null,
        marks: null,
        room_number: "",
      });
      fetchTeams();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateTeam = async (id: string, updates: any) => {
    const { error } = await supabase.from("teams").update(updates).eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Team updated" });
      setEditingTeam(null);
      fetchTeams();
    }
  };

  const handleDeleteTeam = async (id: string) => {
    if (!(await confirmDialog("Delete this team?"))) return;
    const { error } = await supabase.from("teams").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Team deleted" });
      fetchTeams();
    }
  };

  const handleUpdateTheme = async (id: string, description: string, problemStatement?: string) => {
    const updates: any = { description };
    if (problemStatement !== undefined) updates.problem_statement = problemStatement;
    const { error } = await supabase.from("hackathon_themes").update(updates).eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Theme updated" });
      setEditingTheme(null);
      fetchThemes();
    }
  };

  const handleAddTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const iconFile = (e.target as HTMLFormElement).querySelector<HTMLInputElement>('input[name="theme_icon"]')
      ?.files?.[0];
    let iconUrl = "default";
    if (iconFile) {
      try {
        iconUrl = await uploadToStorage(iconFile, "theme-icons");
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
        return;
      }
    }
    const { error } = await supabase.from("hackathon_themes").insert([
      {
        title: formData.get("title") as string,
        description: formData.get("description") as string,
        // Keep structured statements in the existing text column for backward compatibility.
        problem_statement: JSON.stringify(
          [1, 2, 3].map((n) => ({
            title: String(formData.get(`ps${n}_title`) || "").trim(),
            description: String(formData.get(`ps${n}_description`) || "").trim(),
            expectedDirection: String(formData.get(`ps${n}_direction`) || "").trim(),
          })),
        ),
        icon_url: iconUrl,
        display_order: parseInt(formData.get("display_order") as string) || 0,
      },
    ]);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Theme added" });
      (e.target as HTMLFormElement).reset();
      fetchThemes();
    }
  };

  const handleDeleteTheme = async (id: string) => {
    if (!(await confirmDialog("Delete this theme?"))) return;
    const { error } = await supabase.from("hackathon_themes").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Theme deleted" });
      fetchThemes();
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate(loginPath);
  };

  const getExportTeamRoster = (team: any) => {
    const details = Array.isArray(team.member_details) ? team.member_details : [];
    const legacyMembers = Array.isArray(team.team_members) ? team.team_members : [];

    const normalize = (value: any) =>
      String(value ?? "")
        .trim()
        .toLowerCase();
    const toMember = (member: any) => ({
      name: typeof member === "string" ? member.trim() : String(member?.name ?? "").trim(),
      roll: typeof member === "object" && member ? String(member.roll ?? member.roll_number ?? "").trim() : "",
      course: typeof member === "object" && member ? String(member.course ?? member.program ?? "").trim() : "",
      phone: typeof member === "object" && member ? String(member.phone ?? "").trim() : "",
      email: typeof member === "object" && member ? String(member.email ?? "").trim() : "",
      photo_url:
        typeof member === "object" && member
          ? String(member.photo_url ?? member.avatar_url ?? member.profile_photo_url ?? "").trim()
          : "",
    });

    const leaderDetail = details.find((member: any) => normalize(member?.role) === "leader");
    const leader = {
      name: String(leaderDetail?.name || team.team_leader || "").trim(),
      roll: String(leaderDetail?.roll || team.leader_roll || "").trim(),
      course: String(leaderDetail?.course || "").trim(),
      phone: String(leaderDetail?.phone || team.leader_phone || "").trim(),
      email: String(leaderDetail?.email || team.leader_email || "").trim(),
      photo_url: String(leaderDetail?.photo_url || leaderDetail?.avatar_url || team.leader_photo_url || "").trim(),
    };

    const samePerson = (candidate: any, reference: any) => {
      const candidateEmail = normalize(candidate.email);
      const referenceEmail = normalize(reference.email);
      const candidateRoll = normalize(candidate.roll);
      const referenceRoll = normalize(reference.roll);
      const candidatePhone = normalize(candidate.phone).replace(/[^0-9]/g, "");
      const referencePhone = normalize(reference.phone).replace(/[^0-9]/g, "");
      const candidateName = normalize(candidate.name);
      const referenceName = normalize(reference.name);

      if (candidateEmail && referenceEmail && candidateEmail === referenceEmail) return true;
      if (candidateRoll && referenceRoll && candidateRoll === referenceRoll) return true;
      if (candidatePhone && referencePhone && candidatePhone === referencePhone) return true;
      // Some legacy rows only contain names. Exclude a name-only copy of the leader too.
      return !!candidateName && !!referenceName && candidateName === referenceName;
    };

    const members: any[] = [];
    const addIfValid = (raw: any) => {
      const member = toMember(raw);
      if (!member.name || samePerson(member, leader)) return;
      const duplicate = members.some((existing) => {
        const emailMatch = normalize(member.email) && normalize(existing.email) === normalize(member.email);
        const rollMatch = normalize(member.roll) && normalize(existing.roll) === normalize(member.roll);
        const phoneMatch =
          normalize(member.phone).replace(/[^0-9]/g, "") &&
          normalize(existing.phone).replace(/[^0-9]/g, "") === normalize(member.phone).replace(/[^0-9]/g, "");
        const nameMatch = normalize(existing.name) === normalize(member.name);
        return !!(emailMatch || rollMatch || phoneMatch || nameMatch);
      });
      if (!duplicate && members.length < 3) members.push(member);
    };

    // Prefer structured member records, then use legacy names only to fill missing slots.
    details.forEach((member: any) => addIfValid(member));
    legacyMembers.forEach((member: any) => addIfValid(member));

    return { leader, members };
  };

  const handleExportCSV = () => {
    if (teams.length === 0) {
      toast({
        title: "No data",
        description: "No teams to export",
        variant: "destructive",
      });
      return;
    }

    const getTeamRoster = getExportTeamRoster;

    const rosters = teams.map((team: any) => ({
      team,
      ...getTeamRoster(team),
    }));

    const maxMembers = Math.max(0, ...rosters.map((roster) => roster.members.length));

    const headers = [
      "TEAM ID",
      "TEAM NAME",

      "TEAM LEADER - NAME",
      "TEAM LEADER - ROLL NUMBER",
      "TEAM LEADER - COURSE",
      "TEAM LEADER - PHONE NUMBER",
      "TEAM LEADER - EMAIL",
    ];

    for (let i = 0; i < maxMembers; i++) {
      const memberNumber = i + 2;

      headers.push(
        `MEMBER ${memberNumber} - NAME`,
        `MEMBER ${memberNumber} - ROLL NUMBER`,
        `MEMBER ${memberNumber} - COURSE`,
        `MEMBER ${memberNumber} - PHONE NUMBER`,
        `MEMBER ${memberNumber} - EMAIL`,
      );
    }

    const rows = rosters.map(({ team, leader, members }) => {
      const row: any[] = [
        team.team_id || "",
        team.team_name || "",

        leader.name,
        leader.roll,
        leader.course,
        leader.phone,
        leader.email,
      ];

      for (let i = 0; i < maxMembers; i++) {
        const member = members[i];

        row.push(
          member?.name || "",
          member?.roll || "",
          member?.course || "",
          member?.phone || "",
          member?.email || "",
        );
      }

      return row;
    });

    const csv = [
      headers.map((value) => csvCell(value)).join(","),
      ...rows.map((row) => row.map((value) => csvCell(value ?? "")).join(",")),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `AARAMBHATHON-2.0-Complete-Team-Roster-${new Date().toISOString().split("T")[0]}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    toast({
      title: "Export successful",
      description: `${teams.length} teams exported with complete participant details.`,
    });
  };

  const handleAddJudge = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const imageFile = (e.target as HTMLFormElement).querySelector<HTMLInputElement>('input[name="judge_photo"]')
      ?.files?.[0];
    let photoUrl = "";
    if (imageFile) {
      try {
        photoUrl = await uploadToStorage(imageFile, "judges");
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
        return;
      }
    } else {
      toast({ title: "Error", description: "Please upload a photo", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("judges").insert([
      {
        name: formData.get("name") as string,
        title: formData.get("title") as string,
        photo_url: photoUrl,
        bio: formData.get("bio") as string,
        linkedin_url: formData.get("linkedin_url") as string,
        display_order: parseInt(formData.get("display_order") as string) || 0,
      },
    ]);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Judge added" });
      (e.target as HTMLFormElement).reset();
      fetchJudges();
    }
  };

  const handleDeleteJudge = async (id: string) => {
    const { error } = await supabase.from("judges").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Judge deleted" });
      fetchJudges();
    }
  };

  const handleAddMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const imageFile = (e.target as HTMLFormElement).querySelector<HTMLInputElement>('input[name="mentor_photo"]')
      ?.files?.[0];
    let photoUrl = "";
    if (imageFile) {
      try {
        photoUrl = await uploadToStorage(imageFile, "mentors");
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
        return;
      }
    } else {
      toast({ title: "Error", description: "Please upload a photo", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("mentors").insert([
      {
        name: formData.get("name") as string,
        expertise: formData.get("expertise") as string,
        photo_url: photoUrl,
        bio: formData.get("bio") as string,
        linkedin_url: formData.get("linkedin_url") as string,
        display_order: parseInt(formData.get("display_order") as string) || 0,
      },
    ]);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Mentor added" });
      (e.target as HTMLFormElement).reset();
      fetchMentors();
    }
  };

  const handleDeleteMentor = async (id: string) => {
    const { error } = await supabase.from("mentors").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Mentor deleted" });
      fetchMentors();
    }
  };

  const handleAddRefreshment = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const detailsText = formData.get("details") as string;
    const detailsArray = detailsText ? detailsText.split("\n").filter((d) => d.trim()) : [];
    const imageFile = (e.target as HTMLFormElement).querySelector<HTMLInputElement>('input[name="image_file"]')
      ?.files?.[0];
    let imageUrl = "";
    if (imageFile) {
      try {
        imageUrl = await uploadToStorage(imageFile, "refreshments");
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
        return;
      }
    } else {
      toast({ title: "Error", description: "Please upload an image", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("refreshments").insert([
      {
        name: formData.get("name") as string,
        description: formData.get("description") as string,
        price: parseFloat(formData.get("price") as string),
        image_url: imageUrl,
        category: formData.get("category") as string,
        details: detailsArray,
        quantity_info: formData.get("quantity_info") as string,
        display_order: parseInt(formData.get("display_order") as string) || 0,
      },
    ]);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Refreshment added" });
      (e.target as HTMLFormElement).reset();
      fetchRefreshments();
    }
  };

  const handleDeleteRefreshment = async (id: string) => {
    if (!(await confirmDialog("Delete this refreshment?"))) return;
    const { error } = await supabase.from("refreshments").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Refreshment deleted" });
      fetchRefreshments();
    }
  };

  const handleUpdateOrderStatus = async (id: string, status: string, transactionId?: string) => {
    const updateData: any = { payment_status: status };
    if (transactionId) updateData.transaction_id = transactionId;
    const { error } = await supabase.from("refreshment_orders").update(updateData).eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Order updated" });
      fetchOrders();
    }
  };

  const handleAddSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const logoFile = (e.target as HTMLFormElement).querySelector<HTMLInputElement>('input[name="sponsor_logo"]')
      ?.files?.[0];
    let logoUrl = "";
    if (logoFile) {
      try {
        logoUrl = await uploadToStorage(logoFile, "sponsor-logos");
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
        return;
      }
    } else {
      toast({ title: "Error", description: "Please upload a logo", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("sponsors").insert([
      {
        name: formData.get("name") as string,
        logo_url: logoUrl,
        website_url: (formData.get("website_url") as string) || null,
        tier: (formData.get("tier") as string) || "gold",
        display_order: parseInt(formData.get("display_order") as string) || 0,
      },
    ]);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Sponsor added" });
      (e.target as HTMLFormElement).reset();
      fetchSponsors();
    }
  };

  const handleDeleteSponsor = async (id: string) => {
    if (!(await confirmDialog("Delete this sponsor?"))) return;
    const { error } = await supabase.from("sponsors").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Sponsor deleted" });
      fetchSponsors();
    }
  };

  const handleAddAdmin = async () => {
    const email = adminEmail.trim().toLowerCase();
    if (!email) return;
    setAdminLoading(true);
    try {
      // Grant portal access first — the OTP endpoint only serves authorised addresses.
      const { error: grantErr } = await supabase
        .from("attendance_staff" as any)
        .insert({ email, portal: "coordinator", label: "Coordinator admin" });
      if (grantErr && !grantErr.message?.includes("duplicate")) throw grantErr;

      const { data, error } = await supabase.functions.invoke("send-email", {
        body: { type: "send_otp", portal: "coordinator", data: { email } },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "Success", description: `Access granted and OTP sent to ${email}.` });
      setAdminEmail("");
      fetchStaff();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setAdminLoading(false);
    }
  };

  /* ------------------------- attendance portal access ------------------------ */

  const fetchStaff = async () => {
    const { data } = await supabase
      .from("attendance_staff" as any)
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setStaff(data as any[]);
  };

  const addStaff = async (portal: "attendance" | "coordinator") => {
    const email = staffEmail.trim().toLowerCase();
    if (!email) return;
    setStaffLoading(true);
    try {
      const { data: savedStaff, error } = await supabase
        .from("attendance_staff" as any)
        .insert({ email, portal, label: staffLabel.trim() || null }).select('id').single();
      if (error) throw error;
      toast({ title: "Access granted", description: `${email} can now log into the ${portal} portal.` });
      setStaffEmail("");
      setStaffLabel("");
      fetchStaff();
      if (portal === 'attendance') {
        try {
          const volunteer = savedStaff as unknown as { id: string } | null;
          if (!volunteer?.id) throw new Error('Saved volunteer could not be found.');
          await inviteVolunteer(volunteer.id);
          toast({ title: 'Volunteer invitation accepted for sending' });
        } catch (inviteError: any) {
          toast({ title: 'Access saved, but invitation was not sent', description: inviteError.message, variant: 'destructive' });
        }
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setStaffLoading(false);
    }
  };

  const removeStaff = async (id: string) => {
    const { error } = await supabase
      .from("attendance_staff" as any)
      .delete()
      .eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Removed", description: "Portal access revoked." });
    fetchStaff();
  };

  // Room is fixed per scanning admin so every scan is attributed to a known room.
  const setStaffRoom = async (id: string, room: string) => {
    const { error } = await supabase
      .from("attendance_staff" as any)
      .update({ room: room || null })
      .eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Room assigned", description: room ? `Scans will be tagged "${room}"` : "Room cleared" });
    fetchStaff();
  };

  /* --------------------- per-participant attendance QR ---------------------- */

  const fetchMemberCreds = async () => {
    const { data } = await supabase
      .from("member_credentials" as any)
      .select("*")
      .order("team_id")
      .order("member_index")
      .limit(3000);
    if (data) setMemberCreds(data as any[]);
  };

  const memberQrBody = (m: any) => {
    const team = teams.find((t: any) => t.team_id === m.team_id);
    return {
      type: "member_attendance_qr",
      to_email: m.member_email,
      to_name: m.member_name,
      data: {
        member_id: m.member_id,
        member_name: m.member_name,
        member_email: m.member_email,
        team_id: m.team_id,
        team_name: team?.team_name || m.team_id,
        qr_value: m.member_id,
      },
    };
  };

  const sendMemberQr = async (m: any) => {
    if (!m.member_email) throw new Error(`${m.member_name} has no email on file`);
    const { data, error } = await supabase.functions.invoke("send-email", { body: memberQrBody(m) });
    if (error) throw error;
    if ((data as any)?.error) throw new Error((data as any).error);
  };

  /** Bulk QR mails go to the manual mail queue; batches are sent on demand. */
  const sendAllMemberQrs = async (list: any[]) => {
    const withMail = list.filter((m) => m.member_email);
    if (withMail.length === 0) {
      toast({ title: "Nothing to send", description: "No participants with email addresses.", variant: "destructive" });
      return { sent: 0, failed: 0 };
    }
    const added = enqueueMail(
      "attendance_qr",
      "Attendance QR codes",
      withMail.map((m) => ({
        id: `${m.member_id}-${m.member_email}`,
        label: m.member_name,
        email: m.member_email,
        body: memberQrBody(m),
      })),
    );
    toast({
      title: "Queued",
      description: `${added} QR emails added to the mail queue. Press “Send next batch” to send.`,
    });
    return { sent: 0, failed: 0 };
  };

  /* ------- OTP-gated: randomise participant IDs + resend every entry QR ------ */

  const fetchQrAudit = async () => {
    const { data } = await supabase
      .from("qr_regeneration_log" as any)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) setQrAuditLog(data as any[]);
  };

  const sendQrOtp = async () => {
    if (qrOtpBusy || qrTimer.resendIn > 0) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const mail = user?.email?.toLowerCase() || "";
    if (!mail) {
      toast({ title: "Not signed in", variant: "destructive" });
      return;
    }
    setQrOtpEmail(mail);
    setQrOtpBusy(true);
    const { data, error } = await supabase.functions.invoke("send-email", {
      body: { type: "send_otp", data: { email: mail }, portal: "coordinator" },
    });
    setQrOtpBusy(false);
    if (data?.code === "otp_cooldown") {
      qrTimer.resume(data);
      setQrOtpStep("otp");
      toast({ title: "Code already requested", description: data.error });
      return;
    }
    if (error || (data as any)?.error) {
      toast({
        title: "Could not send OTP",
        description: (data as any)?.error || error?.message,
        variant: "destructive",
      });
      return;
    }
    setQrOtpStep("otp");
    qrTimer.start(data);
    toast({ title: "OTP sent", description: `Check ${mail}` });
  };

  /* ------- OTP-gated: release/unrelease results (marks go live all at once) ------ */

  const fetchResultsStatus = async () => {
    const { data } = await supabase.rpc("results_released" as any);
    setResultsReleased(!!data);
    const { data: cfg } = await supabase
      .from("site_settings" as any)
      .select("value")
      .eq("key", "results")
      .maybeSingle();
    setResultsMeta((cfg as any)?.value || null);
  };

  const sendReleaseOtp = async (targetReleased: boolean) => {
    if (relBusy || relTimer.resendIn > 0) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const mail = user?.email?.toLowerCase() || "";
    if (!mail) {
      toast({ title: "Not signed in", variant: "destructive" });
      return;
    }
    setRelBusy(true);
    const { data, error } = await supabase.functions.invoke("send-email", {
      body: { type: "send_otp", data: { email: mail }, portal: "coordinator" },
    });
    setRelBusy(false);
    if (data?.code === "otp_cooldown") {
      relTimer.resume(data);
      setRelPendingAction(targetReleased);
      setRelOtpStep("otp");
      toast({ title: "Code already requested", description: data.error });
      return;
    }
    if (error || (data as any)?.error) {
      toast({
        title: "Could not send OTP",
        description: (data as any)?.error || error?.message,
        variant: "destructive",
      });
      return;
    }
    setRelPendingAction(targetReleased);
    relTimer.start(data);
    setRelOtpStep("otp");
    toast({ title: "OTP sent", description: `Check ${mail}` });
  };

  const confirmReleaseToggle = async () => {
    setRelBusy(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const mail = user?.email?.toLowerCase() || "";
      const { data: vr, error: verr } = await supabase.functions.invoke("send-email", {
        body: { type: "verify_otp", data: { email: mail, otp: relOtp }, portal: "coordinator" },
      });
      if (verr || (vr as any)?.error) throw new Error((vr as any)?.error || verr?.message || "Invalid OTP");
      const { data, error } = await supabase.rpc("set_results_released" as any, { _released: relPendingAction });
      if (error || (data as any)?.success === false)
        throw new Error((data as any)?.error || error?.message || "Failed");
      toast({
        title: relPendingAction ? "Results are LIVE" : "Results pulled back to draft",
        description: relPendingAction
          ? "Marks are now visible on Participants & Finalists."
          : "Marks are hidden from public pages again.",
      });
      setRelOtpStep("idle");
      setRelOtp("");
      fetchResultsStatus();
    } catch (e: any) {
      toast({ title: "Could not update release state", description: e.message, variant: "destructive" });
    } finally {
      setRelBusy(false);
    }
  };

  /**
   * Replaces legacy Roman-numeral suffixes (-I, -II) with unique random digits,
   * re-sends every entry QR and writes an audit row (operator + counts).
   */
  const regenerateAllQrs = async () => {
    setQrSending(true);
    try {
      const { data: vr, error: verr } = await supabase.functions.invoke("send-email", {
        body: { type: "verify_otp", data: { email: qrOtpEmail, otp: qrOtp }, portal: "coordinator" },
      });
      if (verr || (vr as any)?.error) throw new Error((vr as any)?.error || verr?.message || "Invalid OTP");

      // Upgrade any legacy participant code (AARAMBH…003-2 / -II) to the clean
      // TEAMID + 3 alphanumeric format server-side so attendance history that
      // already references the old code is rewritten in the same transaction.
      const { data: norm, error: nErr } = await supabase.rpc("normalize_member_ids" as any);
      if (nErr || (norm as any)?.success === false) {
        throw new Error((norm as any)?.error || nErr?.message || "Could not upgrade participant codes");
      }
      const regenerated = Number((norm as any)?.changed || 0);
      const { data: fresh } = await supabase
        .from("member_credentials" as any)
        .select("*")
        .order("team_id");
      const updated: any[] = (fresh as any[]) || memberCreds;

      await fetchMemberCreds();
      setQrOtpStep("idle");
      setQrOtp("");
      const counts = await sendAllMemberQrs(updated.filter((m: any) => m.member_email));

      await supabase.from("qr_regeneration_log" as any).insert({
        operator_email: qrOtpEmail,
        regenerated_count: regenerated,
        emails_sent: counts?.sent || 0,
        emails_failed: counts?.failed || 0,
        notes: `${memberCreds.length} participants scanned`,
      });
      setQrLastRun({ regenerated, sent: counts?.sent || 0, failed: counts?.failed || 0, operator: qrOtpEmail });
      setQrConfirmOpen(true);
      fetchQrAudit();
    } catch (e: any) {
      toast({ title: "Regeneration failed", description: e.message, variant: "destructive" });
    } finally {
      setQrSending(false);
    }
  };

  /** Temporary, print-optimized team directory: exactly one A4 page per team. */
  const handleExportTeamDirectoryPdf = (list: any[]) => {
    if (!list.length) {
      toast({
        title: "No teams to export",
        description: "There are no teams in the current list.",
        variant: "destructive",
      });
      return;
    }

    const escapeHtml = (value: any) =>
      String(value ?? "").replace(
        /[&<>"']/g,
        (char) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[char] || char,
      );

    const pages = list
      .map((team: any, teamIndex: number) => {
        const roster = getExportTeamRoster(team);
        const participants = [
          { ...roster.leader, role: "TEAM LEADER" },
          ...roster.members.map((member: any) => ({ ...member, role: "TEAM MEMBER" })),
        ]
          .filter((person: any) => person.name)
          .slice(0, 4);

        const participantCards = participants
          .map((person: any, index: number) => {
            const initials = String(person.name || "?")
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part: string) => part[0] || "")
              .join("")
              .toUpperCase();
            const photo = String(
              person.photo_url ||
                person.avatar_url ||
                person.profile_photo_url ||
                person.profile_picture ||
                person.image_url ||
                "",
            ).trim();
            const avatar = photo
              ? `<div class="avatar-wrap"><img class="avatar" src="${escapeHtml(photo)}" alt=""/><span class="avatar-fallback">${escapeHtml(initials)}</span></div>`
              : `<div class="avatar-wrap"><span class="avatar-fallback visible">${escapeHtml(initials)}</span></div>`;
            return `<article class="person-card">
          <div class="person-main">${avatar}<div class="person-heading"><div class="person-role">${person.role === "TEAM LEADER" ? '<span class="leader-dot"></span>' : ""}${person.role}</div><div class="person-name">${escapeHtml(person.name)}</div></div><div class="person-index">${String(index + 1).padStart(2, "0")}</div></div>
          <div class="person-fields">
            <div class="field"><span>ROLL NUMBER</span><strong>${escapeHtml(person.roll || "Not provided")}</strong></div>
            <div class="field"><span>COURSE</span><strong>${escapeHtml(person.course || "Not provided")}</strong></div>
            <div class="field email-field"><span>EMAIL ADDRESS</span><strong>${escapeHtml(person.email || "Not provided")}</strong></div>
          </div>
        </article>`;
          })
          .join("");

        return `<section class="team-page" aria-label="Team ${teamIndex + 1}">
        <div class="top-rule"></div>
        <header class="page-header">
          <div class="brand-line"><span class="brand-mark">A</span><span>AARAMBHATHON 2.0</span><span class="brand-divider"></span><span class="doc-label">PARTICIPANT DIRECTORY</span></div>
          <div class="team-kicker">TEAM PROFILE <span>•</span> ${String(teamIndex + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}</div>
          <h1 class="team-title">${escapeHtml(team.team_name || "Unnamed Team")}</h1>
          <div class="team-meta"><span class="meta-label">TEAM ID</span><strong>${escapeHtml(team.team_id || "—")}</strong><span class="meta-spacer"></span><span class="count-pill">${participants.length} ${participants.length === 1 ? "PARTICIPANT" : "PARTICIPANTS"}</span></div>
        </header>
        <div class="section-heading"><div><span class="section-kicker">OFFICIAL ROSTER</span><h2>Team members</h2></div><span class="section-note">Verified registration details</span></div>
        <div class="people-grid">${participantCards || '<div class="empty">No participant details available for this team.</div>'}</div>
        <footer class="page-footer"><span>AARAMBHATHON 2.0 <b>·</b> TEAM DIRECTORY</span><span>INTERNAL EVENT RECORD</span></footer>
      </section>`;
      })
      .join("");

    const printWindow = window.open("", "_blank", "width=1100,height=900");
    if (!printWindow) {
      toast({
        title: "Pop-up blocked",
        description: "Allow pop-ups for this dashboard, then try exporting again.",
        variant: "destructive",
      });
      return;
    }

    printWindow.document.open();
    printWindow.document
      .write(`<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>AARAMBHATHON 2.0 - Team Directory</title>
      <style>
        @page { size: A4 portrait; margin: 0; }
        * { box-sizing: border-box; }
        html, body { margin: 0 !important; padding: 0 !important; width: 210mm; color: #172235; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body { background: #edf1f6; }
        .team-page { width: 210mm; height: 297mm; min-height: 297mm; max-height: 297mm; padding: 13mm 14mm 12mm; margin: 10mm auto; background: #fff; position: relative; overflow: hidden; display: flex; flex-direction: column; break-after: page; page-break-after: always; }
        .team-page:last-child { break-after: auto; page-break-after: auto; }
        .top-rule { position: absolute; left: 0; right: 0; top: 0; height: 3mm; background: #142b49; }
        .page-header { flex: 0 0 auto; border-bottom: 1px solid #dce4ed; padding-bottom: 8mm; }
        .brand-line { display: flex; align-items: center; gap: 2.5mm; color: #243c5a; font-size: 8px; font-weight: 800; letter-spacing: 1.5px; }
        .brand-mark { width: 8mm; height: 8mm; border-radius: 2mm; background: #142b49; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 13px; letter-spacing: 0; }
        .brand-divider { width: 1px; height: 4mm; background: #cbd5e1; margin: 0 1mm; }
        .doc-label { color: #7a8798; font-size: 7px; letter-spacing: 1.3px; }
        .team-kicker { margin-top: 9mm; color: #718096; font-size: 8px; font-weight: 800; letter-spacing: 1.7px; }
        .team-kicker span { color: #b0bac7; padding: 0 1mm; }
        .team-title { margin: 3mm 0 4mm; color: #13243a; font-size: 27px; line-height: 1.12; font-weight: 800; letter-spacing: -.55px; overflow-wrap: anywhere; }
        .team-meta { display: flex; align-items: center; gap: 3mm; min-height: 9mm; }
        .meta-label { color: #8491a2; font-size: 7px; font-weight: 800; letter-spacing: 1.4px; }
        .team-meta strong { background: #eef3f8; border: 1px solid #dce5ef; color: #1c426b; border-radius: 2mm; padding: 2mm 3mm; font-size: 9px; letter-spacing: .4px; overflow-wrap: anywhere; }
        .meta-spacer { flex: 1; }
        .count-pill { color: #42617f; background: #f4f7fa; border: 1px solid #e3e9f0; border-radius: 20px; padding: 2mm 3mm; font-size: 7px; font-weight: 800; letter-spacing: .8px; white-space: nowrap; }
        .section-heading { display: flex; justify-content: space-between; align-items: end; margin: 8mm 0 4mm; flex: 0 0 auto; }
        .section-kicker { color: #8a97a7; font-size: 7px; font-weight: 800; letter-spacing: 1.6px; }
        .section-heading h2 { margin: 1.5mm 0 0; color: #172b44; font-size: 17px; line-height: 1.1; font-weight: 800; }
        .section-note { color: #98a3b1; font-size: 8px; }
        .people-grid { display: grid; grid-template-columns: 1fr; grid-auto-rows: 42mm; gap: 3.5mm; flex: 0 0 auto; min-height: 0; }
        .person-card { height: 42mm; min-height: 42mm; max-height: 42mm; border: 1px solid #dce4ed; border-radius: 3mm; background: #fbfcfe; padding: 4mm 4.5mm; overflow: hidden; break-inside: avoid !important; page-break-inside: avoid !important; }
        .person-main { height: 16mm; display: flex; align-items: center; gap: 4mm; border-bottom: 1px solid #e8edf3; padding-bottom: 3mm; }
        .avatar-wrap { width: 12mm; height: 12mm; flex: 0 0 12mm; position: relative; border-radius: 50%; overflow: hidden; background: #e9eff6; }
        .avatar { display: block; width: 12mm; height: 12mm; border-radius: 50%; object-fit: cover; background: #e9eff6; }
        .avatar-fallback { display: none; position: absolute; inset: 0; align-items: center; justify-content: center; border-radius: 50%; color: #244d75; background: #e6eef7; font-size: 11px; font-weight: 800; }
        .avatar-fallback.visible { display: flex; }
        .person-heading { flex: 1; min-width: 0; }
        .person-role { color: #78879a; font-size: 6.5px; font-weight: 800; letter-spacing: 1.2px; margin-bottom: 1.2mm; }
        .leader-dot { display: inline-block; width: 1.5mm; height: 1.5mm; border-radius: 50%; background: #c18a35; margin-right: 1.5mm; vertical-align: 1px; }
        .person-name { color: #172a42; font-size: 12px; line-height: 1.15; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .person-index { color: #b1bdca; font-size: 11px; font-weight: 800; align-self: flex-start; }
        .person-fields { display: grid; grid-template-columns: 1fr 1fr; column-gap: 6mm; row-gap: 2.5mm; padding-top: 3mm; }
        .field { min-width: 0; }
        .field span { display: block; color: #96a2b0; font-size: 6px; font-weight: 800; letter-spacing: 1px; margin-bottom: 1mm; }
        .field strong { display: block; color: #33445a; font-size: 8.5px; line-height: 1.2; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .email-field { grid-column: 1 / -1; }
        .empty { border: 1px dashed #cbd5e1; border-radius: 3mm; padding: 12mm; color: #718096; text-align: center; font-size: 10px; }
        .page-footer { display: flex; justify-content: space-between; margin-top: auto; padding-top: 5mm; border-top: 1px solid #e6ebf1; color: #9aa5b3; font-size: 6.5px; font-weight: 800; letter-spacing: 1px; }
        .page-footer b { color: #c2cbd5; padding: 0 1mm; }
        img.avatar:not([src]), img.avatar[src=""] { display: none; }
        @media screen { .team-page { box-shadow: 0 12px 40px rgba(15,23,42,.12); } }
        @media print {
          html, body { width: 210mm !important; background: #fff !important; }
          .team-page { margin: 0 !important; box-shadow: none !important; }
        }
      </style></head><body>${pages}<script>
        (() => {
          const fallback = (img) => { img.style.display = 'none'; const node = img.parentElement && img.parentElement.querySelector('.avatar-fallback'); if (node) node.style.display = 'flex'; };
          const images = Array.from(document.querySelectorAll('img.avatar'));
          images.forEach(img => { img.addEventListener('error', () => fallback(img), { once: true }); if (img.complete && img.naturalWidth === 0) fallback(img); });
          const waitForImages = Promise.all(images.map(img => new Promise(resolve => {
            if (img.complete) { if (!img.naturalWidth) fallback(img); resolve(); return; }
            const done = () => resolve(); img.addEventListener('load', done, { once: true }); img.addEventListener('error', () => { fallback(img); done(); }, { once: true });
            setTimeout(() => { if (!img.complete || !img.naturalWidth) fallback(img); resolve(); }, 7000);
          })));
          Promise.all([waitForImages, document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()]).then(() => {
            setTimeout(() => { window.focus(); window.print(); }, 500);
          });
          window.onafterprint = () => window.close();
        })();
      </script></body></html>`);
    printWindow.document.close();
  };

  /** Branded PDF roster of the currently listed teams. */
  const handleExportTeamsPdf = async (list: any[]) => {
    if (list.length === 0) {
      toast({ title: "No teams to export", variant: "destructive" });
      return;
    }
    await exportTeamsPdf(
      list.map((t: any) => ({
        team_id: t.team_id,
        team_name: t.team_name,
        team_leader: t.team_leader,
        leader_email: t.leader_email,
        members: getExportTeamRoster(t).members.length + 1,
        room_number: t.room_number,
      })),
      { subtitle: `${list.length} teams • AARAMBHATHON 2.0`, fileName: "aarambhathon-teams.pdf" },
    );
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const { error } = await supabase.from("announcements").insert([
      {
        title: formData.get("title") as string,
        description: formData.get("description") as string,
        date: (formData.get("date") as string) || null,
        highlight: (formData.get("highlight") as string) === "on",
        display_order: parseInt(formData.get("display_order") as string) || 0,
      },
    ]);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Announcement added" });
      (e.target as HTMLFormElement).reset();
      fetchAnnouncements();
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!(await confirmDialog("Delete this announcement?"))) return;
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Announcement deleted" });
      fetchAnnouncements();
    }
  };

  const handleUpdateAnnouncement = async (id: string, title: string, description: string, highlight: boolean) => {
    const { error } = await supabase.from("announcements").update({ title, description, highlight }).eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Announcement updated" });
      setEditingAnnouncement(null);
      fetchAnnouncements();
    }
  };

  const FileUploadField = ({
    name,
    accept,
    required,
    label,
  }: {
    name: string;
    accept: string;
    required?: boolean;
    label: string;
  }) => (
    <div>
      <label className="block mb-2 text-sm font-medium text-muted-foreground">{label}</label>
      <label className="flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 hover:border-primary/60 hover:bg-primary/10 transition-all cursor-pointer group">
        <ImagePlus className="w-5 h-5 text-primary/60 group-hover:text-primary transition-colors" />
        <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
          Choose file...
        </span>
        <input
          name={name}
          type="file"
          accept={accept}
          required={required}
          className="hidden"
          onChange={(e) => {
            const label = e.target.closest("label");
            const span = label?.querySelector("span");
            if (span && e.target.files?.[0]) span.textContent = e.target.files[0].name;
          }}
        />
      </label>
    </div>
  );

  const getInitials = (name: string) =>
    name
      ?.split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "??";

  /** Sidebar navigation — values match the TabsContent below. */
  const ALL_NAV_ITEMS = [
    { value: "teams", label: "Teams", icon: Users },
    { value: "payments", label: "Payments", icon: Wallet },
    { value: "rooms", label: "Rooms", icon: DoorOpen },
    { value: "winners", label: "Winners", icon: Trophy },
    { value: "members", label: "Member Desk", icon: UserCog },
    { value: "attendance", label: "Attendance", icon: ScanLine },
    { value: "lookup", label: "Lookup", icon: Search },
    { value: "submissions", label: "PPT/PDF", icon: FileText },
    { value: "presentation", label: "Evaluation", icon: ClipboardList },
    { value: "marksheet", label: "Marksheet", icon: Table2 },
    { value: "themes", label: "Themes", icon: Palette },
    { value: "sponsors", label: "Sponsors", icon: Handshake },
    { value: "announcements", label: "Announcements", icon: Megaphone },
    { value: "judges", label: "Judges", icon: Scale },
    { value: "mentors", label: "Organisers", icon: UsersRound },
    { value: "certs", label: "Certificates", icon: Award },
    { value: "food", label: "Food Coupons", icon: Coffee },
    { value: "refreshments", label: "Refreshments", icon: Coffee },
    { value: "emails", label: "Email Audit", icon: Mail },
    { value: "audit", label: "Staff Audit", icon: History },
    { value: "highlights", label: "Highlights", icon: Sparkles },
    { value: "gallery", label: "Gallery", icon: Images },
    { value: "engagement", label: "Engage", icon: Zap },
    { value: "messages", label: "Messages", icon: MessageSquare },
    { value: "analytics", label: "Analytics", icon: BarChart3 },
    { value: "feedback", label: "Feedback", icon: Star },
    { value: "resources", label: "Resources", icon: FolderOpen },
    { value: "admin", label: "Admin", icon: ShieldCheck },
    { value: "broadcast", label: "Broadcast", icon: Radio },
  ];

  /**
   * A team manager sees the very same console, limited to the sections the
   * coordinator granted. With no grant list every section renders.
   */
  const NAV_ITEMS = allowedSections?.length
    ? ALL_NAV_ITEMS.filter(
        (item) =>
          allowedSections.includes(item.value) ||
          (["payments", "rooms", "winners"].includes(item.value) && allowedSections.includes("teams")),
      )
    : ALL_NAV_ITEMS;

  // Keep the open tab inside the granted set.
  useEffect(() => {
    if (NAV_ITEMS.length && !NAV_ITEMS.some((i) => i.value === activeTab)) {
      setActiveTab(NAV_ITEMS[0].value);
    }
  }, [allowedSections?.join(","), activeTab]);

  // Submissions live in their own table (one per team); fall back to the legacy
  // copy stored inside member_details for teams that submitted before the move.
  const getTeamSubmissions = (team: any) => {
    const rows = teamSubmissions
      // Only completed submissions count; 'uploading'/'failed' rows are attempts, not files.
      .filter((s: any) => s.team_id === team.team_id && (!s.status || s.status === "submitted"))
      .map((s: any) => ({ url: s.file_url, name: s.file_name || "submission", uploaded_at: s.uploaded_at }));
    if (rows.length) return rows;
    const details = (team.member_details as any[]) || [];
    return details[0]?.submissions || [];
  };

  const participantCount = teams.reduce((total, team) => total + 1 + (team.team_members?.length || 0), 0);
  const finalistCount = teams.filter((team: any) => team.is_finalist).length;
  const submissionCount = teams.filter((team: any) => getTeamSubmissions(team).length > 0).length;

  const activeNavItem = NAV_ITEMS.find((item) => item.value === activeTab) || NAV_ITEMS[0];

  return (
    <div className="coordinator-dashboard min-h-screen overflow-x-clip bg-background px-3 py-3 pb-24 text-foreground sm:px-5 sm:py-5 lg:px-7 lg:pb-5">
      <style>{`
        .coordinator-dashboard {
          --dashboard-glow: hsl(var(--primary) / .12);
        }

        .coordinator-dashboard .coordinator-card {
          position: relative;
          overflow: hidden;
          border: 1px solid hsl(var(--primary) / .11);
          border-radius: 22px;
          background:
            linear-gradient(
              145deg,
              hsl(var(--card) / .96),
              hsl(var(--card) / .72)
            );
          box-shadow:
            0 16px 55px hsl(var(--background) / .18),
            inset 0 1px 0 hsl(var(--foreground) / .025);
          transition:
            border-color .3s ease,
            box-shadow .3s ease,
            transform .3s ease;
        }

        .coordinator-dashboard .coordinator-card:hover {
          border-color: hsl(var(--primary) / .19);
          box-shadow:
            0 20px 65px hsl(var(--background) / .24),
            0 0 34px hsl(var(--primary) / .045),
            inset 0 1px 0 hsl(var(--foreground) / .03);
        }

        .coordinator-dashboard .dashboard-sidebar {
          background:
            linear-gradient(
              160deg,
              hsl(var(--card) / .96),
              hsl(var(--card) / .72)
            );
          border: 1px solid hsl(var(--primary) / .12);
          box-shadow:
            0 18px 65px hsl(var(--background) / .28),
            inset 0 1px 0 hsl(var(--foreground) / .025);
          backdrop-filter: blur(22px);
        }

        .coordinator-dashboard .dashboard-nav {
          scrollbar-width: thin;
          scrollbar-color: hsl(var(--primary) / .25) transparent;
        }

        .coordinator-dashboard .dashboard-nav::-webkit-scrollbar {
          width: 4px;
        }

        .coordinator-dashboard .dashboard-nav::-webkit-scrollbar-thumb {
          background: hsl(var(--primary) / .2);
          border-radius: 99px;
        }

        .coordinator-dashboard .dashboard-tab-content > [data-state="active"] {
          animation: dashboardContentIn .42s cubic-bezier(.22,1,.36,1);
        }

        @keyframes dashboardContentIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .coordinator-dashboard .dashboard-shimmer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background:
            linear-gradient(
              110deg,
              transparent 20%,
              hsl(var(--primary) / .045) 45%,
              transparent 70%
            );
          transform: translateX(-100%);
          animation: dashboardShimmer 8s ease-in-out infinite;
        }

        @keyframes dashboardShimmer {
          0%, 55% { transform: translateX(-100%); }
          78%, 100% { transform: translateX(100%); }
        }

        .coordinator-dashboard .dashboard-scroll {
          scrollbar-width: thin;
          scrollbar-color: hsl(var(--primary) / .18) transparent;
        }

        .coordinator-dashboard .dashboard-scroll::-webkit-scrollbar {
          width: 5px;
          height: 5px;
        }

        .coordinator-dashboard .dashboard-scroll::-webkit-scrollbar-thumb {
          background: hsl(var(--primary) / .18);
          border-radius: 999px;
        }

        .coordinator-dashboard,
        .coordinator-dashboard * {
          box-sizing: border-box;
        }

        .coordinator-dashboard {
          overflow-x: clip;
        }

        .coordinator-dashboard img,
        .coordinator-dashboard video,
        .coordinator-dashboard iframe,
        .coordinator-dashboard canvas,
        .coordinator-dashboard svg {
          max-width: 100%;
        }

        @media (max-width: 1023px) {
          .coordinator-dashboard .dashboard-tab-content,
          .coordinator-dashboard .dashboard-tab-content > *,
          .coordinator-dashboard [data-radix-tabs-content] {
            min-width: 0;
            max-width: 100%;
          }

          .coordinator-dashboard [data-radix-tabs-content] {
            overflow-x: hidden;
          }

          .coordinator-dashboard .coordinator-card {
            border-radius: 18px;
          }

          .coordinator-dashboard .coordinator-card > * {
            min-width: 0;
          }

          .coordinator-dashboard input,
          .coordinator-dashboard textarea,
          .coordinator-dashboard select,
          .coordinator-dashboard button {
            max-width: 100%;
          }

          .coordinator-dashboard table {
            display: block;
            max-width: 100%;
            overflow-x: auto;
          }

          .coordinator-dashboard pre,
          .coordinator-dashboard code {
            max-width: 100%;
            overflow-x: auto;
          }
        }

        @media (max-width: 639px) {
          .coordinator-dashboard {
            padding-bottom: 82px;
          }

          .coordinator-dashboard .dashboard-header {
            border-radius: 18px;
          }

          .coordinator-dashboard .dashboard-header p {
            line-height: 1.25;
          }
        }


        /* ============================================================
           PINNED WORKSPACE
           Header + overview travel as one opaque layer so content
           never shows through the pinned cards while scrolling.
           ============================================================ */
        .coordinator-dashboard .dashboard-pinned-shell {
          position: relative;
          z-index: 50;
        }

        .coordinator-dashboard .dashboard-overview {
          position: relative;
          padding: 0 0 8px;
        }

        @media (min-width: 1024px) {
          .coordinator-dashboard .dashboard-pinned-shell {
            position: sticky;
            top: 0;
            margin: -4px -7px 10px;
            padding: 8px 7px 10px;
            background:
              linear-gradient(
                180deg,
                hsl(var(--background) / .99) 0%,
                hsl(var(--background) / .97) 82%,
                hsl(var(--background) / .86) 100%
              );
            backdrop-filter: blur(18px);
            -webkit-backdrop-filter: blur(18px);
          }

          .coordinator-dashboard .dashboard-header {
            min-height: 76px;
          }

          .coordinator-dashboard .dashboard-overview > div {
            min-height: 70px;
          }
        }

        /* ============================================================
           MOBILE SIDEBAR
           ============================================================ */
        @media (max-width: 1023px) {
          .coordinator-dashboard .dashboard-sidebar {
            width: min(86vw, 340px);
            max-width: 340px;
          }

          .coordinator-dashboard .dashboard-sidebar .dashboard-nav {
            max-height: calc(100vh - 92px);
            padding-bottom: max(18px, env(safe-area-inset-bottom));
          }

          .coordinator-dashboard .dashboard-sidebar .dashboard-nav button {
            min-height: 46px;
          }
        }

        /* ============================================================
           MOBILE QUICK NAV — Teams / Lookup / Scan / Messages / Admin
           ============================================================ */
        .coordinator-dashboard .mobile-quick-dock {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 70;
          width: 100%;
          padding: 0 10px max(8px, env(safe-area-inset-bottom));
          pointer-events: none;
          box-sizing: border-box;
        }

        .coordinator-dashboard .mobile-quick-dock__bar {
          position: relative;
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          align-items: end;
          width: min(100%, 430px);
          min-height: 68px;
          margin: 0 auto;
          padding: 5px;
          gap: 2px;
          border: 1px solid hsl(var(--border) / .72);
          border-radius: 22px;
          background: linear-gradient(180deg, hsl(var(--card) / .96), hsl(var(--background) / .97));
          box-shadow: 0 -16px 45px hsl(var(--background) / .42), 0 0 0 1px hsl(var(--primary) / .025);
          backdrop-filter: blur(24px) saturate(1.15);
          -webkit-backdrop-filter: blur(24px) saturate(1.15);
          pointer-events: auto;
          box-sizing: border-box;
        }

        .coordinator-dashboard .mobile-quick-dock__bar::before {
          content: "";
          position: absolute;
          left: 12%;
          right: 12%;
          top: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, hsl(var(--primary) / .35), transparent);
          pointer-events: none;
        }

        .coordinator-dashboard .mobile-quick-dock__item {
          position: relative;
          min-width: 0;
          height: 58px;
          padding: 3px 2px 4px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 3px;
          border: 0;
          border-radius: 15px;
          background: transparent;
          color: hsl(var(--muted-foreground));
          font-size: 8px;
          line-height: 1;
          font-weight: 650;
          letter-spacing: .01em;
          transition: color .22s ease, background-color .22s ease, transform .22s ease;
          -webkit-tap-highlight-color: transparent;
        }

        .coordinator-dashboard .mobile-quick-dock__item:active {
          transform: scale(.96);
        }

        .coordinator-dashboard .mobile-quick-dock__item.is-active {
          color: hsl(var(--primary));
          background: hsl(var(--primary) / .065);
        }

        .coordinator-dashboard .mobile-quick-dock__icon-wrap {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 30px;
          border-radius: 10px;
        }

        .coordinator-dashboard .mobile-quick-dock__item.is-active .mobile-quick-dock__icon-wrap {
          background: hsl(var(--primary) / .09);
        }

        .coordinator-dashboard .mobile-quick-dock__item > span:last-child {
          display: block;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .coordinator-dashboard .mobile-quick-dock__item--featured {
          height: 66px;
          margin-top: -22px;
          z-index: 2;
          color: hsl(var(--foreground));
          background: transparent;
        }

        .coordinator-dashboard .mobile-quick-dock__scan-ring {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 52px;
          height: 52px;
          border-radius: 50%;
          border: 1px solid hsl(var(--primary) / .48);
          background: radial-gradient(circle at 50% 35%, hsl(var(--card) / 1), hsl(var(--background) / .98));
          color: hsl(var(--primary));
          box-shadow:
            0 0 0 4px hsl(var(--background) / .94),
            0 0 25px hsl(var(--primary) / .17);
          transition: box-shadow .25s ease, border-color .25s ease;
        }

        .coordinator-dashboard .mobile-quick-dock__item--featured.is-active .mobile-quick-dock__scan-ring,
        .coordinator-dashboard .mobile-quick-dock__item--featured:active .mobile-quick-dock__scan-ring {
          border-color: hsl(var(--primary) / .75);
          box-shadow:
            0 0 0 4px hsl(var(--background) / .94),
            0 0 32px hsl(var(--primary) / .28);
        }

        .coordinator-dashboard .mobile-nav-count {
          position: absolute;
          top: 0;
          right: -1px;
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 15px;
          height: 15px;
          padding: 0 3px;
          border-radius: 999px;
          background: hsl(var(--accent));
          color: hsl(var(--accent-foreground));
          font-size: 7px;
          font-weight: 800;
          line-height: 1;
        }

        /* ============================================================
           TEAMS — mobile-first containment and readable controls
           ============================================================ */
        @media (max-width: 639px) {
          .coordinator-dashboard {
            padding-bottom: 86px;
          }

          .coordinator-dashboard .dashboard-header {
            margin-bottom: 10px;
            padding: 9px 10px;
            border-radius: 18px;
          }

          .coordinator-dashboard .dashboard-header img {
            display: none;
          }

          .coordinator-dashboard .dashboard-header .flex.items-center.gap-4 {
            gap: 8px;
          }

          .coordinator-dashboard .dashboard-header h1 {
            font-size: 13px;
          }

          .coordinator-dashboard .dashboard-header .rounded-xl.border {
            padding: 7px 8px;
          }

          .coordinator-dashboard .teams-tab-content .coordinator-card {
            padding: 15px !important;
            border-radius: 18px;
          }

          .coordinator-dashboard .teams-tab-content h2 {
            font-size: 18px;
            line-height: 1.2;
          }

          .coordinator-dashboard .teams-tab-content form {
            gap: 12px;
          }

          .coordinator-dashboard .teams-tab-content .flex.justify-end {
            display: grid;
            grid-template-columns: 1fr;
            gap: 8px;
          }

          .coordinator-dashboard .teams-tab-content .flex.justify-end button {
            width: 100%;
            margin-left: 0 !important;
          }

          .coordinator-dashboard .teams-tab-content .grid.grid-cols-2 {
            grid-template-columns: 1fr;
          }

          .coordinator-dashboard .teams-tab-content .space-y-3 > div {
            min-width: 0;
          }

          .coordinator-dashboard .teams-tab-content .space-y-3 > div > .flex.justify-between {
            align-items: flex-start;
          }

          .coordinator-dashboard .teams-tab-content .space-y-3 > div .flex.gap-2.shrink-0 {
            flex-shrink: 0;
          }

          .coordinator-dashboard .teams-tab-content input,
          .coordinator-dashboard .teams-tab-content textarea,
          .coordinator-dashboard .teams-tab-content button {
            min-height: 42px;
          }

          .coordinator-dashboard .teams-tab-content input[type="checkbox"] {
            min-height: 16px;
            width: 16px;
          }
        }

        @media (max-width: 380px) {
          .coordinator-dashboard .mobile-quick-dock {
            padding-left: 5px;
            padding-right: 5px;
          }

          .coordinator-dashboard .mobile-quick-dock__bar {
            min-height: 65px;
            border-radius: 20px;
          }

          .coordinator-dashboard .mobile-quick-dock__item {
            height: 55px;
            font-size: 7px;
          }

          .coordinator-dashboard .mobile-quick-dock__item--featured {
            height: 62px;
            margin-top: -19px;
          }

          .coordinator-dashboard .mobile-quick-dock__scan-ring {
            width: 48px;
            height: 48px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .coordinator-dashboard *,
          .coordinator-dashboard *::before,
          .coordinator-dashboard *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[1600px]">
        <div className="dashboard-pinned-shell">
          {/* ========================================================
            PREMIUM TOP BAR
            ======================================================== */}
          <motion.header
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="dashboard-header relative mb-2 overflow-hidden rounded-[20px] border border-primary/10 bg-card/90 px-3 py-2.5 shadow-[0_14px_45px_hsl(var(--background)/.22)] backdrop-blur-2xl sm:mb-3 sm:px-5 sm:py-3 lg:px-6"
          >
            <div className="dashboard-shimmer" />

            <div className="relative flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-4">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open dashboard navigation"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/[.05] text-primary lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/")}
                  className="group hidden shrink-0 sm:block"
                  aria-label="Open Aarambhathon website"
                >
                  <img
                    src={aarambhLogo}
                    alt="Aarambhathon"
                    className="h-8 w-auto object-contain transition-all duration-300 group-hover:brightness-125 sm:h-12"
                  />
                </button>

                <div className="hidden h-9 w-px bg-border/[.05] md:block" />

                <div className="min-w-0 flex-1 sm:flex-none">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate font-['Orbitron'] text-sm font-black tracking-tight sm:text-lg">{title}</h1>
                    <span className="rounded-full border border-secondary/20 bg-secondary/[.08] px-2 py-0.5 font-['Orbitron'] text-[7px] font-bold tracking-[.18em] text-secondary">
                      {badge}
                    </span>
                  </div>
                  <p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">
                    Control centre · AARAMBHATHON 2.0
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <div className="flex items-center gap-2 rounded-xl border border-primary/10 bg-background/35 px-3 py-2">
                  <span className="relative flex h-2 w-2">
                    <motion.span
                      className="absolute inset-0 rounded-full bg-secondary"
                      animate={{ scale: [1, 2.2, 1], opacity: [0.7, 0, 0.7] }}
                      transition={{ duration: 1.7, repeat: Infinity }}
                    />
                    <span className="relative h-2 w-2 rounded-full bg-secondary" />
                  </span>
                  <span className="font-['Orbitron'] text-[8px] font-bold tracking-[.15em] text-muted-foreground">
                    LIVE
                  </span>
                </div>

                <Button
                  onClick={handleLogout}
                  variant="outline"
                  className="rounded-xl border-border/60 bg-background/30"
                >
                  <LogOut className="h-4 w-4 sm:mr-2" />
                  <span className="hidden sm:inline">Logout</span>
                </Button>
              </div>
            </div>
          </motion.header>

          {/* ========================================================
            QUICK OVERVIEW
            ======================================================== */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="dashboard-overview hidden grid-cols-4 gap-2.5 lg:grid"
          >
            {[
              {
                label: "Teams",
                value: teams.length,
                icon: Users,
                tone: "primary",
              },
              {
                label: "Participants",
                value: participantCount,
                icon: UsersRound,
                tone: "secondary",
              },
              {
                label: "Finalists",
                value: finalistCount,
                icon: Award,
                tone: "accent",
              },
              {
                label: "Submissions",
                value: submissionCount,
                icon: FileText,
                tone: "primary",
              },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.1 + index * 0.05 }}
                className="group relative overflow-hidden rounded-2xl border border-primary/[.08] bg-card/45 px-4 py-3.5 backdrop-blur-xl transition-all duration-300 hover:border-primary/[.18] hover:bg-card/60"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[.16em] text-muted-foreground">
                      {stat.label}
                    </p>
                    <p
                      className={[
                        "mt-1 font-['Orbitron'] text-xl font-black",
                        stat.tone === "secondary"
                          ? "text-secondary"
                          : stat.tone === "accent"
                            ? "text-accent"
                            : "text-primary",
                      ].join(" ")}
                    >
                      {stat.value}
                    </p>
                  </div>

                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/10 bg-primary/[.045]">
                    <stat.icon
                      className={[
                        "h-4 w-4",
                        stat.tone === "secondary"
                          ? "text-secondary"
                          : stat.tone === "accent"
                            ? "text-accent"
                            : "text-primary",
                      ].join(" ")}
                    />
                  </div>
                </div>

                <motion.div
                  className="absolute bottom-0 left-4 h-px w-10 bg-primary/35"
                  animate={{ width: ["24px", "48px", "24px"], opacity: [0.25, 0.7, 0.25] }}
                  transition={{ duration: 3, repeat: Infinity, delay: index * 0.3 }}
                />
              </motion.div>
            ))}
          </motion.div>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            setActiveTab(value);
            setMobileSidebarOpen(false);
          }}
          className="relative lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start lg:gap-5"
        >
          {/* ======================================================
              RESPONSIVE SIDEBAR
              Desktop: pinned navigation.
              Mobile: compact off-canvas navigation — never a
              horizontal scrolling strip.
              ====================================================== */}
          <AnimatePresence>
            {mobileSidebarOpen && (
              <motion.button
                type="button"
                aria-label="Close navigation"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileSidebarOpen(false)}
                className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
              />
            )}
          </AnimatePresence>

          <aside
            className={[
              "dashboard-sidebar z-50 overflow-hidden rounded-[24px]",
              "fixed inset-y-0 left-0 w-[min(86vw,320px)] rounded-l-none rounded-r-[26px]",
              "border-l-0 bg-card/95 shadow-[18px_0_60px_hsl(var(--background)/.35)] backdrop-blur-2xl",
              "transition-transform duration-300 ease-out lg:relative lg:inset-auto lg:z-auto lg:w-auto lg:rounded-[24px] lg:border lg:shadow-[0_18px_65px_hsl(var(--background)/.28)] lg:translate-x-0 lg:sticky lg:top-[178px]",
              mobileSidebarOpen ? "translate-x-0" : "-translate-x-full",
            ].join(" ")}
          >
            <div className="relative border-b border-border/40 px-4 pb-4 pt-4">
              <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
              <div className="flex items-center gap-3">
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-primary/15 bg-primary/[.05]">
                  <img src={aarambhLogo} alt="" aria-hidden="true" className="h-7 w-auto object-contain" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-['Orbitron'] text-[9px] font-black tracking-[.18em]">CONTROL CENTRE</p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{activeNavItem.label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  aria-label="Close navigation"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/[.05] text-muted-foreground hover:bg-primary/10 hover:text-foreground lg:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="dashboard-nav dashboard-scroll max-h-[calc(100vh-190px)] overflow-y-auto p-2">
              <TabsList className="flex h-auto w-full flex-col gap-1 bg-transparent p-0">
                {NAV_ITEMS.map((item, index) => (
                  <TabsTrigger
                    key={item.value}
                    value={item.value}
                    className="group relative h-11 w-full shrink-0 justify-start gap-3 rounded-xl border border-transparent px-3 text-xs font-medium text-muted-foreground transition-all duration-200 hover:bg-primary/[.045] hover:text-foreground data-[state=active]:border-primary/15 data-[state=active]:bg-primary/[.09] data-[state=active]:text-foreground data-[state=active]:shadow-[0_8px_25px_hsl(var(--primary)/.07)]"
                  >
                    <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary opacity-0 transition-opacity duration-200 group-data-[state=active]:opacity-100" />
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background/30 transition-colors duration-200 group-data-[state=active]:bg-primary/10">
                      <item.icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
                    {index === 0 && teams.length > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[8px] font-bold text-primary">
                        {teams.length}
                      </span>
                    )}
                    {item.value === "messages" && contactMessages.length > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-accent/10 px-1.5 py-0.5 text-[8px] font-bold text-accent">
                        {contactMessages.length > 99 ? "99+" : contactMessages.length}
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <div className="hidden border-t border-border/35 p-3 lg:block">
              <div className="rounded-xl bg-background/25 px-3 py-2.5">
                <p className="font-['Orbitron'] text-[7px] font-bold tracking-[.2em] text-muted-foreground/[.05]">
                  SESSION
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground">Secure admin access</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-secondary shadow-[0_0_9px_hsl(var(--secondary)/.8)]" />
                </div>
              </div>
            </div>
          </aside>

          <div className="dashboard-tab-content min-w-0">
            {!allowedSections?.length && <PublishSiteCopy />}
            {!allowedSections?.length && <TeamQuickSearch />}
            {/* TEAMS TAB */}

            <TabsContent value="payments" className="space-y-5">
              <PaymentVerification />
            </TabsContent>
            <TabsContent value="food" className="space-y-5">
              <FoodCoupons />
            </TabsContent>
            <TabsContent value="rooms" className="space-y-5">
              <RoomAllocation />
            </TabsContent>
            <TabsContent value="winners" className="space-y-5">
              <WinnersDeclare />
            </TabsContent>

            <TabsContent value="teams" className="teams-tab-content space-y-5">
              <TeamEditorControl />
              <div className="flex justify-end">
                <Button onClick={handleExportCSV} variant="outline">
                  <FileDown className="mr-2 h-4 w-4" /> Export All Teams CSV
                </Button>
                <Button onClick={() => handleExportTeamsPdf(teams)} variant="outline" className="ml-3">
                  <FileDown className="mr-2 h-4 w-4" /> Export All Teams PDF
                </Button>
                <Button onClick={() => handleExportTeamDirectoryPdf(teams)} variant="default" className="ml-3">
                  <FileDown className="mr-2 h-4 w-4" /> Export Team Directory PDF
                </Button>
              </div>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Add New Team</h2>
                <form onSubmit={handleAddTeam} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      placeholder="Team ID (e.g., TEAM001)"
                      value={teamForm.team_id}
                      onChange={(e) => setTeamForm({ ...teamForm, team_id: e.target.value })}
                      required
                    />
                    <Input
                      placeholder="Team Name"
                      value={teamForm.team_name}
                      onChange={(e) => setTeamForm({ ...teamForm, team_name: e.target.value })}
                      required
                    />
                  </div>
                  <Input
                    placeholder="Team Leader Name"
                    value={teamForm.team_leader}
                    onChange={(e) => setTeamForm({ ...teamForm, team_leader: e.target.value })}
                    required
                  />
                  {teamForm.team_members.map((member, idx) => (
                    <Input
                      key={idx}
                      placeholder={`Team Member ${idx + 1}`}
                      value={member}
                      onChange={(e) => {
                        const newMembers = [...teamForm.team_members];
                        newMembers[idx] = e.target.value;
                        setTeamForm({ ...teamForm, team_members: newMembers });
                      }}
                    />
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setTeamForm({ ...teamForm, team_members: [...teamForm.team_members, ""] })}
                  >
                    + Add Member
                  </Button>
                  <div className="flex gap-4 items-center">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={teamForm.is_winner}
                        onChange={(e) => setTeamForm({ ...teamForm, is_winner: e.target.checked })}
                      />
                      <span>Winner Team</span>
                    </label>
                    {teamForm.is_winner && (
                      <Input
                        type="number"
                        placeholder="Rank"
                        value={teamForm.winner_rank || ""}
                        onChange={(e) => setTeamForm({ ...teamForm, winner_rank: parseInt(e.target.value) || null })}
                        className="w-32"
                        min="1"
                        max="3"
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <Input
                      type="number"
                      placeholder="Marks (optional)"
                      value={teamForm.marks || ""}
                      onChange={(e) => setTeamForm({ ...teamForm, marks: parseInt(e.target.value) || null })}
                    />
                    <Input
                      placeholder="Room Number (optional)"
                      value={teamForm.room_number}
                      onChange={(e) => setTeamForm({ ...teamForm, room_number: e.target.value })}
                    />
                  </div>
                  <Button type="submit" disabled={loading} className="w-full">
                    {loading ? "Adding..." : "Add Team"}
                  </Button>
                </form>
              </Card>

              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">All Teams ({teams.length})</h2>
                <Input
                  placeholder="Search ID, team, member, phone, roll, email..."
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  className="mb-4"
                />
                <div className="space-y-3">
                  <select
                    aria-label="Team follow-up"
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value as TeamFollowUp)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="all">All teams</option>
                    <option value="payment">Payment needs review</option>
                    <option value="submission">Missing submission</option>
                    <option value="room">Finalists without rooms</option>
                    <option value="contact">Missing leader contact</option>
                    <option value="image">Missing team image</option>
                  </select>
                  {teams
                    .filter((team) => needsFollowUp(team, followUp, getTeamSubmissions(team).length > 0))
                    .filter((team) => matchesTeamSearch(team, teamSearch))
                    .map((team) => (
                      <div key={team.id} className="p-4 border rounded-lg hover:bg-accent/5 transition">
                        {editingTeam === team.id ? (
                          <>
                            <TeamFullEditor
                              team={team}
                              onDone={() => {
                                setEditingTeam(null);
                                fetchTeams();
                              }}
                            />
                            <TeamEditHistory teamId={team.team_id} />
                          </>
                        ) : (
                          <div className="flex justify-between items-start">
                            <div
                              className="flex-1 cursor-pointer"
                              onClick={() => setSelectedTeamView(selectedTeamView?.id === team.id ? null : team)}
                            >
                              <p className="font-bold text-lg">
                                {team.team_id} - {team.team_name}
                              </p>
                              <p className="text-sm text-muted-foreground mt-1">Leader: {team.team_leader}</p>
                              {team.passcode && (
                                <p className="text-xs text-muted-foreground">
                                  Password: <span className="font-mono text-primary">{team.passcode}</span>
                                </p>
                              )}
                              {team.payment_transaction_id && (
                                <p className="text-xs text-muted-foreground">
                                  Payment transaction:{" "}
                                  <span className="font-mono text-foreground">{team.payment_transaction_id}</span>
                                </p>
                              )}
                              {team.team_logo_url && (
                                <ResilientImage
                                  src={team.team_logo_url}
                                  alt={`${team.team_name} logo`}
                                  className="mt-2 h-16 w-16 rounded-lg border border-border object-cover"
                                />
                              )}
                              {team.team_members?.length > 0 && (
                                <p className="text-sm text-muted-foreground">Members: {team.team_members.join(", ")}</p>
                              )}
                              {team.room_number && (
                                <p className="text-sm text-muted-foreground">Room: {team.room_number}</p>
                              )}
                              {team.marks !== null && (
                                <p className="text-sm font-semibold text-primary">Marks: {team.marks}</p>
                              )}

                              {/* Finalist toggle */}
                              <label
                                className="flex items-center gap-2 mt-2 cursor-pointer"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  checked={(team as any).is_finalist || false}
                                  onChange={async (e) => {
                                    const { error } = await supabase
                                      .from("teams")
                                      .update({ is_finalist: e.target.checked } as any)
                                      .eq("id", team.id);
                                    if (error)
                                      toast({ title: "Error", description: error.message, variant: "destructive" });
                                    else {
                                      toast({
                                        title: "Success",
                                        description: `${team.team_name} ${e.target.checked ? "marked as" : "removed from"} finalist`,
                                      });
                                      fetchTeams();
                                    }
                                  }}
                                  className="accent-accent w-4 h-4"
                                />
                                <span
                                  className={`text-xs font-semibold ${(team as any).is_finalist ? "text-accent" : "text-muted-foreground"}`}
                                >
                                  {(team as any).is_finalist ? "⭐ Finalist" : "Mark as Finalist"}
                                </span>
                              </label>

                              {team.is_winner && (
                                <>
                                  <p className="text-sm font-semibold text-primary mt-1">
                                    🏆 Winner - Rank {team.winner_rank}
                                  </p>
                                  <div className="mt-2">
                                    <WinnerImageUpload
                                      teamId={team.team_id}
                                      rank={team.winner_rank || 1}
                                      currentPhotoUrl={team.winner_photo_url}
                                      onUploaded={async (url) => {
                                        await supabase
                                          .from("teams")
                                          .update({ winner_photo_url: url } as any)
                                          .eq("id", team.id);
                                        fetchTeams();
                                      }}
                                    />
                                    {team.winner_photo_url && (
                                      <ResilientImage
                                        src={team.winner_photo_url}
                                        alt="Winner"
                                        className="mt-2 w-32 h-20 object-cover rounded-lg border border-primary/30"
                                      />
                                    )}
                                  </div>
                                </>
                              )}

                              {/* Expanded detail view */}
                              {selectedTeamView?.id === team.id && (
                                <div className="mt-4 p-4 rounded-xl bg-primary/5 border border-primary/20 space-y-3">
                                  <h4 className="font-bold text-primary text-sm">Member Details</h4>
                                  {((team.member_details as any[]) || []).map((m: any, idx: number) => (
                                    <div
                                      key={idx}
                                      className="flex items-start gap-3 p-3 rounded-lg bg-card/50 border border-border"
                                    >
                                      <div
                                        className={`w-10 h-10 rounded-full border-2 ${m.role === "leader" ? "border-accent/60" : "border-primary/40"} bg-muted flex items-center justify-center overflow-hidden shrink-0`}
                                      >
                                        {m.photo_url ? (
                                          <ResilientImage
                                            src={m.photo_url}
                                            alt={m.name}
                                            className="w-full h-full object-cover"
                                          />
                                        ) : (
                                          <span className="text-xs font-bold">{getInitials(m.name)}</span>
                                        )}
                                      </div>
                                      <div className="text-xs space-y-0.5">
                                        <p className="font-bold text-sm">
                                          {m.name}{" "}
                                          <span
                                            className={`text-[10px] px-1.5 py-0.5 rounded-full ${m.role === "leader" ? "bg-accent/20 text-accent" : "bg-primary/20 text-primary"}`}
                                          >
                                            {m.role === "leader" ? "Leader" : "Member"}
                                          </span>
                                        </p>
                                        {m.roll && <p className="text-muted-foreground">Roll: {m.roll}</p>}
                                        {m.course && <p className="text-muted-foreground">Course: {m.course}</p>}
                                        {m.branch && <p className="text-muted-foreground">Branch: {m.branch}</p>}
                                        {m.university_name && (
                                          <p className="text-muted-foreground">University: {m.university_name}</p>
                                        )}
                                        {m.year && <p className="text-muted-foreground">Year: {m.year}</p>}
                                        {m.phone && <p className="text-muted-foreground">Phone: {m.phone}</p>}
                                        {m.email && <p className="text-muted-foreground">Email: {m.email}</p>}
                                      </div>
                                    </div>
                                  ))}
                                  {((team.member_details as any[]) || []).length === 0 && (
                                    <p className="text-xs text-muted-foreground">No detailed member data</p>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <Button variant="outline" size="sm" onClick={() => setEditingTeam(team.id)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="destructive" size="sm" onClick={() => handleDeleteTeam(team.id)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  {teams.length === 0 && <p className="text-center text-muted-foreground py-8">No teams added yet</p>}
                </div>
              </Card>
            </TabsContent>

            {/* ATTENDANCE TAB */}
            <TabsContent value="members" className="space-y-5">
              <MemberHub />
            </TabsContent>

            <TabsContent value="attendance" className="space-y-5">
              <AttendanceSlots />
              {/* Coordinator scanner */}
              <Card className="coordinator-card overflow-hidden p-0">
                <div className="border-b border-border/50 bg-primary/[.025] px-4 py-4 sm:px-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/[.07] text-primary">
                        <ScanLine className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-lg font-bold sm:text-xl">Live Attendance Scanner</h2>
                        <p className="mt-0.5 text-xs leading-5 text-muted-foreground sm:text-sm">
                          Enter the room first, then scan participant QR codes to mark attendance.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-secondary/20 bg-secondary/[.06] px-3 py-1.5 text-[10px] font-semibold text-secondary">
                      <span className="h-1.5 w-1.5 rounded-full bg-secondary shadow-[0_0_8px_hsl(var(--secondary)/.8)]" />
                      Attendance ready
                    </span>
                  </div>
                </div>

                <div className="grid min-w-0 gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)]">
                  <div className="min-w-0 space-y-4">
                    <div className="space-y-2">
                      <label
                        htmlFor="coordinator-attendance-room"
                        className="flex items-center gap-2 text-sm font-semibold"
                      >
                        <MapPin className="h-4 w-4 text-primary" />
                        Room number
                        <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="coordinator-attendance-room"
                        list="coordinator-attendance-rooms"
                        value={attendanceRoom}
                        onChange={(e) => {
                          setAttendanceRoom(e.target.value);
                          if (attendanceResult) setAttendanceResult(null);
                        }}
                        placeholder="Enter room number, e.g. Lab 204"
                        autoComplete="off"
                        required
                        className="h-11"
                      />
                      <datalist id="coordinator-attendance-rooms">
                        {roomsList.map((room: any) => (
                          <option key={room.id} value={room.name} />
                        ))}
                      </datalist>
                      <p className="text-[11px] leading-5 text-muted-foreground">
                        Every successful scan is saved against this room. You must provide a room before the camera can
                        start.
                      </p>
                    </div>

                    {!attendanceScanning ? (
                      <div className="flex min-h-[250px] flex-col items-center justify-center rounded-2xl border border-dashed border-primary/20 bg-primary/[.025] px-5 py-8 text-center">
                        <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/15 bg-primary/[.07] text-primary shadow-[0_0_30px_hsl(var(--primary)/.08)]">
                          <Camera className="h-7 w-7" />
                        </span>
                        <p className="text-base font-semibold">Ready to scan</p>
                        <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                          {attendanceRoom.trim()
                            ? `Scanner will record every successful check-in in ${attendanceRoom.trim()}.`
                            : "Enter a room number above to unlock the scanner."}
                        </p>
                      </div>
                    ) : (
                      <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-black shadow-[0_0_35px_hsl(var(--primary)/.08)]">
                        <div className="relative aspect-square w-full sm:aspect-[4/3]">
                          <QrCameraScanner
                            className="h-full w-full"
                            paused={attendanceBusy}
                            onError={(error) => console.error("Coordinator QR scanner error:", error)}
                            onResult={(value) => markAttendanceFromScan(value)}
                          />
                          <div className="pointer-events-none absolute inset-6 rounded-2xl border border-primary/35 sm:inset-10" />
                          <div className="pointer-events-none absolute left-1/2 top-1/2 h-px w-[58%] -translate-x-1/2 bg-primary/60 shadow-[0_0_12px_hsl(var(--primary)/.7)]" />
                          <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1.5 text-[10px] font-semibold text-white backdrop-blur-md">
                            Room {attendanceRoom.trim()}
                          </div>
                          {attendanceBusy && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-[2px]">
                              <div className="rounded-full border border-primary/30 bg-background/85 px-4 py-2 text-xs font-semibold text-primary backdrop-blur-md">
                                Marking attendance…
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <Button
                      type="button"
                      onClick={() => {
                        if (attendanceScanning) {
                          setAttendanceScanning(false);
                        } else {
                          startAttendanceScanner();
                        }
                      }}
                      disabled={attendanceBusy}
                      variant={attendanceScanning ? "outline" : "default"}
                      className="h-11 w-full"
                    >
                      <Camera className="mr-2 h-4 w-4" />
                      {attendanceScanning ? "Stop Scanner" : "Start Scanner"}
                    </Button>
                  </div>

                  <div className="min-w-0 space-y-4">
                    <div className="rounded-2xl border border-primary/10 bg-background/30 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-muted-foreground">
                            Active room
                          </p>
                          <p className="mt-1 break-words text-xl font-bold text-primary">
                            {attendanceRoom.trim() || "Not selected"}
                          </p>
                        </div>
                        <MapPin className="h-5 w-5 shrink-0 text-primary/60" />
                      </div>
                    </div>

                    {attendanceResult ? (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-2xl border border-secondary/20 bg-secondary/[.05] p-4"
                      >
                        <div className="flex items-start gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary/[.12] text-secondary">
                            <CheckCircle2 className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-secondary">Attendance marked</p>
                            <p className="mt-1 break-words text-base font-semibold">
                              {attendanceResult.member_name || "Participant"}
                            </p>
                            <p className="mt-1 break-words text-xs text-muted-foreground">
                              {attendanceResult.member_id || "—"} •{" "}
                              {attendanceResult.team_name || attendanceResult.team_id || "Team"}
                            </p>
                            <p className="mt-1 text-xs font-medium text-primary">
                              Room {attendanceResult.room || attendanceRoom.trim()}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <div className="rounded-2xl border border-border/50 bg-background/25 p-4">
                        <p className="text-sm font-semibold">How it works</p>
                        <ol className="mt-3 space-y-2 text-xs leading-5 text-muted-foreground">
                          <li>
                            <span className="mr-2 text-primary">01</span>Enter the exact room number.
                          </li>
                          <li>
                            <span className="mr-2 text-primary">02</span>Start the camera scanner.
                          </li>
                          <li>
                            <span className="mr-2 text-primary">03</span>Scan the participant QR.
                          </li>
                          <li>
                            <span className="mr-2 text-primary">04</span>Attendance is saved to that room.
                          </li>
                        </ol>
                      </div>
                    )}

                    <div className="rounded-2xl border border-accent/10 bg-accent/[.025] p-4">
                      <p className="text-xs font-semibold text-accent">Room-aware check-in</p>
                      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                        The same attendance RPC used by the attendance portal receives the participant ID, Present
                        status, and selected room.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-border/50 px-4 py-3 sm:px-6">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[11px] text-muted-foreground">
                      Manual fallback is available below if the participant camera code cannot be read.
                    </p>
                    <span className="text-[10px] font-mono text-muted-foreground/60">mark_member_attendance</span>
                  </div>
                </div>
              </Card>

              {/* Attendance portal access */}
              <Card className="coordinator-card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <QrCode className="w-6 h-6 text-primary" />
                  <h2 className="text-2xl font-bold">Attendance Portal Access</h2>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Only these emails can log into <span className="font-mono text-primary">/attendance-login</span> with
                  an OTP. They can scan participants and view history — nothing else.
                </p>
                <div className="flex flex-col md:flex-row gap-3 mb-5">
                  <Input
                    placeholder="Email address"
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    placeholder="Name / note (optional)"
                    value={staffLabel}
                    onChange={(e) => setStaffLabel(e.target.value)}
                    className="flex-1"
                  />
                  <Button onClick={() => addStaff("attendance")} disabled={staffLoading}>
                    {staffLoading ? "Adding..." : "Grant Scanner Access"}
                  </Button>
                </div>
                <div className="space-y-2">
                  {staff.map((s: any) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3 border rounded-lg">
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{s.email}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.portal === "coordinator"
                            ? "Full coordinator access"
                            : s.portal === "presentation"
                              ? "Presentation manager"
                              : "Attendance scanner"}
                          {s.label ? ` • ${s.label}` : ""}
                          {s.portal === "attendance" ? ` • Room: ${s.room || "not assigned"}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {s.portal === "attendance" && (
                          <select
                            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                            value={s.room || ""}
                            onChange={(e) => setStaffRoom(s.id, e.target.value)}
                          >
                            <option value="">No room</option>
                            {roomsList.map((r: any) => (
                              <option key={r.id} value={r.name}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => removeStaff(s.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {staff.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">No portal access granted yet</p>
                  )}
                </div>
              </Card>

              {/* Per-participant QR codes */}
              <Card className="coordinator-card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <Mail className="w-6 h-6 text-accent" />
                  <h2 className="text-2xl font-bold">Participant Entry QR Codes</h2>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Every participant gets their own QR, emailed individually and scanned separately at the desk.
                </p>

                <div className="flex flex-wrap gap-3 mb-4">
                  <Button
                    variant="hero"
                    disabled={qrSending}
                    onClick={() => sendAllMemberQrs(memberCreds.filter((m: any) => m.member_email))}
                  >
                    <Send className="mr-2 h-4 w-4" />
                    {qrSending
                      ? "Sending..."
                      : `Send to All Participants (${memberCreds.filter((m: any) => m.member_email).length})`}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={qrSending}
                    onClick={() => {
                      const finalistIds = new Set(teams.filter((t: any) => t.is_finalist).map((t: any) => t.team_id));
                      sendAllMemberQrs(memberCreds.filter((m: any) => m.member_email && finalistIds.has(m.team_id)));
                    }}
                  >
                    <Send className="mr-2 h-4 w-4" /> Send to Finalists Only
                  </Button>
                  {qrOtpStep === "idle" ? (
                    <Button variant="outline" disabled={qrSending || qrOtpBusy || qrTimer.resendIn > 0} onClick={sendQrOtp}>
                      <RefreshCw className="mr-2 h-4 w-4" /> Regenerate all entry QRs
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Input
                        className="w-32"
                        placeholder="OTP"
                        value={qrOtp}
                        onChange={(e) => setQrOtp(e.target.value)}
                      />
                      <Button disabled={qrSending || qrOtp.length !== 6 || qrTimer.validFor === 0} onClick={regenerateAllQrs}>
                        {qrSending ? "Working…" : "Confirm regenerate"}
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setQrOtpStep("idle");
                          setQrOtp("");
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                  {(qrOtpStep === "otp" || qrTimer.resendIn > 0) && <OtpCountdown validFor={qrTimer.validFor} resendIn={qrTimer.resendIn} busy={qrSending || qrOtpBusy} onResend={sendQrOtp} />}
                  <Button
                    variant="outline"
                    onClick={() => {
                      const headers = ["Team ID", "Team Name", "Participant ID", "Name", "Email"];
                      const rows = memberCreds.map((m: any) => {
                        const t = teams.find((x: any) => x.team_id === m.team_id);
                        return [m.team_id, t?.team_name || "", m.member_id, m.member_name, m.member_email || ""];
                      });
                      const csv = [headers, ...rows].map((r) => r.map((c) => csvCell(c)).join(",")).join("\n");
                      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `participant-qr-codes.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                      toast({ title: "Success", description: "Participant QR list exported!" });
                    }}
                  >
                    <FileDown className="mr-2 h-4 w-4" /> Export Participants CSV
                  </Button>
                </div>
                <div className="mb-5">
                  <ManualMailQueue only={["attendance_qr"]} />
                </div>

                {/* Audit trail for the destructive regeneration action */}
                <div className="mb-5 rounded-xl border border-border/60 bg-muted/20 p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <ClipboardList className="h-4 w-4 text-accent" />
                    <p className="text-sm font-semibold">QR Regeneration Audit Log</p>
                  </div>
                  {qrAuditLog.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No regeneration has been performed yet.</p>
                  ) : (
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                      {qrAuditLog.map((l: any) => (
                        <div
                          key={l.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-border/40 py-1.5"
                        >
                          <span className="font-mono text-primary">{l.operator_email}</span>
                          <span className="text-muted-foreground">
                            {l.regenerated_count} IDs regenerated • {l.emails_sent} emailed
                            {l.emails_failed ? ` • ${l.emails_failed} failed` : ""}
                          </span>
                          <span className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Input
                  placeholder="Search participant, ID, team..."
                  value={qrSearch}
                  onChange={(e) => setQrSearch(e.target.value)}
                  className="mb-4 max-w-md"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[600px] overflow-y-auto">
                  {memberCreds
                    .filter((m: any) => {
                      const q = qrSearch.toLowerCase();
                      const t = teams.find((x: any) => x.team_id === m.team_id);
                      return (
                        !q ||
                        m.member_name?.toLowerCase().includes(q) ||
                        m.member_id?.toLowerCase().includes(q) ||
                        m.team_id?.toLowerCase().includes(q) ||
                        (t?.team_name || "").toLowerCase().includes(q)
                      );
                    })
                    .map((m: any) => {
                      const t = teams.find((x: any) => x.team_id === m.team_id);
                      return (
                        <div key={m.id} className="p-4 border rounded-xl bg-card/50 border-accent/20">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="bg-white p-2 rounded-lg shrink-0">
                              <img
                                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=4&ecc=H&data=${encodeURIComponent(m.member_id)}`}
                                alt={`QR for ${m.member_name}`}
                                className="w-16 h-16"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-sm truncate">{m.member_name}</p>
                              <p className="text-xs font-mono text-primary truncate">{m.member_id}</p>
                              <p className="text-xs text-muted-foreground truncate">{t?.team_name || m.team_id}</p>
                              {m.member_email ? (
                                <p className="text-xs text-muted-foreground truncate">{m.member_email}</p>
                              ) : (
                                <p className="text-xs text-destructive">No email on file</p>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1"
                              disabled={!m.member_email}
                              onClick={async () => {
                                try {
                                  await sendMemberQr(m);
                                  toast({ title: "Sent!", description: `QR emailed to ${m.member_email}` });
                                } catch (e: any) {
                                  toast({
                                    title: "Error",
                                    description: e.message || "Failed to send",
                                    variant: "destructive",
                                  });
                                }
                              }}
                            >
                              <Mail className="mr-2 h-3 w-3" /> Email QR
                            </Button>
                            <a
                              href={`https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=4&ecc=H&download=1&data=${encodeURIComponent(m.member_id)}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Button size="sm" variant="ghost">
                                <FileDown className="h-3 w-3" />
                              </Button>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  {memberCreds.length === 0 && (
                    <p className="text-muted-foreground col-span-full text-center py-4">
                      No participants registered yet.
                    </p>
                  )}
                </div>
              </Card>

              <Card className="coordinator-card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <QrCode className="w-6 h-6 text-secondary" />
                  <h2 className="text-2xl font-bold">Scanning Rooms</h2>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Rooms appear in the attendance portal so every scan is tagged with its location.
                </p>
                <div className="flex gap-2 mb-4 max-w-md">
                  <Input
                    placeholder="e.g. Block C - Lab 204"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                  />
                  <Button onClick={addRoom}>Add room</Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {roomsList.map((r: any) => (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/30 bg-primary/5 text-sm"
                    >
                      {r.name}
                      <button className="text-destructive text-xs" onClick={() => removeRoom(r.id)}>
                        ✕
                      </button>
                    </span>
                  ))}
                  {roomsList.length === 0 && <p className="text-sm text-muted-foreground">No rooms added yet.</p>}
                </div>
              </Card>

              <Card className="coordinator-card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <QrCode className="w-6 h-6 text-accent" />
                  <h2 className="text-2xl font-bold">Attendance Override</h2>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Force a participant present or absent — this overwrites whatever the scanner recorded.
                </p>
                <Input
                  placeholder="Search participant, ID or team..."
                  value={qrSearch}
                  onChange={(e) => setQrSearch(e.target.value)}
                  className="mb-4 max-w-md"
                />
                <div className="space-y-2 max-h-[420px] overflow-y-auto">
                  {memberCreds
                    .filter((m: any) => {
                      const q = qrSearch.toLowerCase();
                      return (
                        !q ||
                        m.member_name?.toLowerCase().includes(q) ||
                        m.member_id?.toLowerCase().includes(q) ||
                        m.team_id?.toLowerCase().includes(q)
                      );
                    })
                    .slice(0, 200)
                    .map((m: any) => {
                      const rec = attendanceRecords.find((r: any) => r.member_id === m.member_id);
                      return (
                        <div
                          key={m.id}
                          className="p-3 border rounded-lg flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm truncate">
                              {m.member_name} <span className="font-mono text-xs text-primary">{m.member_id}</span>
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {rec
                                ? `${rec.is_present ? "Present" : "Absent"} • ${new Date(rec.marked_at).toLocaleString()}${rec.room ? ` • Room ${rec.room}` : ""}${rec.scanned_by ? ` • by ${rec.scanned_by}` : ""}`
                                : "Not marked yet"}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => overrideAttendance(m.member_id, true, rec?.room)}>
                              Present
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => overrideAttendance(m.member_id, false, rec?.room)}
                            >
                              Absent
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </Card>

              <Card className="coordinator-card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <QrCode className="w-6 h-6 text-primary" />
                  <h2 className="text-2xl font-bold">Attendance Overview</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="p-4 rounded-xl bg-primary/10 border border-primary/30 text-center">
                    <p className="text-3xl font-bold text-primary">{attendanceSessions.length}</p>
                    <p className="text-sm text-muted-foreground">Total Scans</p>
                  </div>
                  <div className="p-4 rounded-xl bg-secondary/10 border border-secondary/30 text-center">
                    <p className="text-3xl font-bold text-secondary">
                      {new Set(attendanceSessions.map((s) => s.team_id)).size}
                    </p>
                    <p className="text-sm text-muted-foreground">Teams Scanned</p>
                  </div>
                  <div className="p-4 rounded-xl bg-accent/10 border border-accent/30 text-center">
                    <p className="text-3xl font-bold text-accent">
                      {attendanceRecords.filter((r) => r.is_present).length}
                    </p>
                    <p className="text-sm text-muted-foreground">Members Present</p>
                  </div>
                </div>

                <h3 className="font-bold mb-3">Recent Attendance Sessions</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {attendanceSessions.map((session) => {
                    const teamInfo = teams.find((t) => t.team_id === session.team_id);
                    const sessionRecords = attendanceRecords.filter((r) => r.session_id === session.id);
                    return (
                      <div key={session.id} className="p-3 border rounded-lg">
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-semibold">
                              {session.team_id} {teamInfo ? `- ${teamInfo.team_name}` : ""}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Scanned {session.scan_count}x • {new Date(session.created_at).toLocaleString()}
                            </p>
                          </div>
                          <span
                            className={`text-xs px-2 py-1 rounded-full ${session.scan_count >= 2 ? "bg-destructive/20 text-destructive" : "bg-secondary/20 text-secondary"}`}
                          >
                            {session.scan_count >= 2 ? "Max Scans" : "Active"}
                          </span>
                        </div>
                        {sessionRecords.length > 0 && (
                          <div className="mt-2 grid grid-cols-2 gap-1">
                            {sessionRecords.map((rec) => (
                              <div
                                key={rec.id}
                                className={`text-xs px-2 py-1 rounded ${rec.is_present ? "bg-secondary/10 text-secondary" : "bg-destructive/10 text-destructive"}`}
                              >
                                {rec.member_name}: {rec.is_present ? "✓ Present" : "✗ Absent"}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {attendanceSessions.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No attendance records yet</p>
                  )}
                </div>

                <div className="mt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      const headers = ["Team ID", "Team Name", "Member Name", "Present", "Scanned At"];
                      const rows = attendanceRecords.map((r) => {
                        const team = teams.find((t) => t.team_id === r.team_id);
                        return [
                          r.team_id,
                          team?.team_name || "",
                          r.member_name,
                          r.is_present ? "Yes" : "No",
                          new Date(r.marked_at).toLocaleString(),
                        ];
                      });
                      const csv = [headers, ...rows].map((r) => r.map((c) => csvCell(c)).join(",")).join("\n");
                      const blob = new Blob([csv], { type: "text/csv" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `attendance-${new Date().toISOString().split("T")[0]}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                      toast({ title: "Success", description: "Attendance CSV exported!" });
                    }}
                  >
                    <FileDown className="mr-2 h-4 w-4" /> Export Attendance CSV
                  </Button>
                </div>
              </Card>
            </TabsContent>

            {/* PARTICIPANT LOOKUP TAB */}
            <TabsContent value="lookup" className="space-y-5">
              <ParticipantLookup
                memberCreds={memberCreds}
                attendanceRecords={attendanceRecords}
                teams={teams}
                teamSubmissions={teamSubmissions}
              />
            </TabsContent>

            {/* PRESENTATION EVALUATION TAB */}
            <TabsContent value="presentation" className="space-y-5">
              <PresentationManagement teams={teams} teamSubmissions={teamSubmissions} />
              <ResultsMailer />
            </TabsContent>

            {/* MARKSHEET TAB — spreadsheet-style marks editing */}
            <TabsContent value="marksheet" className="space-y-5">
              <MarksheetTable />
            </TabsContent>

            {/* SUBMISSIONS TAB */}
            <TabsContent value="submissions" className="space-y-5">
              <SubmissionControl />
              <Card className="coordinator-card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <ClipboardList className="w-6 h-6 text-accent" />
                  <h2 className="text-2xl font-bold">PPT / PDF Submissions</h2>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Teams submit via <span className="text-primary font-mono">/submit-ppt</span> using their Team ID +
                  Password
                </p>

                <div className="space-y-3">
                  {teams
                    .filter((t) => getTeamSubmissions(t).length > 0)
                    .map((team) => {
                      const submissions = getTeamSubmissions(team);
                      return (
                        <div key={team.id} className="p-4 border rounded-lg">
                          <p className="font-bold">
                            {team.team_id} - {team.team_name}
                          </p>
                          <div className="mt-2"><SubmissionDelete teamId={team.team_id} onDeleted={() => { fetchSubmissions(); fetchTeams(); }} /></div>
                          <div className="mt-2 space-y-2">
                            {submissions.map((sub: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-3 p-2 rounded-lg bg-muted/30 border border-border"
                              >
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{sub.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {new Date(sub.uploaded_at).toLocaleString()}
                                  </p>
                                </div>
                                <div className="flex gap-2 shrink-0">
                                  <Button size="sm" variant="outline" onClick={() => setPreviewUrl(sub.url)}>
                                    <Eye className="h-4 w-4 mr-1" /> Preview
                                  </Button>
                                  <a href={fileViewUrl(sub.url, sub.name)} target="_blank" rel="noreferrer">
                                    <Button size="sm">Open / Download</Button>
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  {teams.filter((t) => getTeamSubmissions(t).length > 0).length === 0 && (
                    <p className="text-center text-muted-foreground py-8">
                      No submissions yet. Teams can upload at /submit-ppt
                    </p>
                  )}
                </div>
              </Card>

              {/* RESULTS RELEASE CONTROL — marks stay draft until OTP-verified release */}
              <Card className="coordinator-card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <Star className="w-6 h-6 text-primary" />
                  <h2 className="text-2xl font-bold">Results Release</h2>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  All marks (totals and category-wise) stay in <span className="font-semibold">draft</span> — hidden
                  from the Participants &amp; Finalists pages — until you release them. Releasing is OTP-verified and
                  makes every team's marks live at once.
                </p>
                <div className="flex flex-wrap items-center gap-3 mb-4">
                  <span
                    className={`text-xs px-3 py-1.5 rounded-full font-semibold ${resultsReleased ? "bg-secondary/20 text-secondary" : "bg-muted text-muted-foreground"}`}
                  >
                    {resultsReleased === null
                      ? "Checking…"
                      : resultsReleased
                        ? "● LIVE — marks visible to everyone"
                        : "● DRAFT — marks hidden"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {teams.filter((t) => t.marks !== null && t.marks !== undefined).length} teams currently have marks
                  </span>
                  {resultsMeta?.released_at && (
                    <span className="text-xs text-muted-foreground">
                      Released {new Date(resultsMeta.released_at).toLocaleString()}
                      {resultsMeta.released_by ? ` by ${resultsMeta.released_by}` : ""}
                    </span>
                  )}
                </div>
                {relOtpStep === "idle" ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="hero"
                      disabled={relBusy || relTimer.resendIn > 0 || resultsReleased === true}
                      onClick={() => sendReleaseOtp(true)}
                    >
                      {relBusy ? "Sending OTP…" : "Release all marks (email verification)"}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={relBusy || relTimer.resendIn > 0 || resultsReleased !== true}
                      onClick={() => sendReleaseOtp(false)}
                    >
                      Pull back to draft
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      className="max-w-[180px]"
                      placeholder="6-digit OTP"
                      value={relOtp}
                      onChange={(e) => setRelOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    />
                    <Button variant="hero" disabled={relBusy || relOtp.length !== 6 || relTimer.validFor === 0} onClick={confirmReleaseToggle}>
                      {relBusy ? "Verifying…" : relPendingAction ? "Verify & release" : "Verify & unpublish"}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setRelOtpStep("idle");
                        setRelOtp("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
                {(relOtpStep === "otp" || relTimer.resendIn > 0) && <OtpCountdown validFor={relTimer.validFor} resendIn={relTimer.resendIn} busy={relBusy} onResend={() => sendReleaseOtp(relPendingAction)} />}
              </Card>

              {/* MARKS UPLOAD SECTION */}
              <Card className="coordinator-card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <UploadCloud className="w-6 h-6 text-primary" />
                  <h2 className="text-2xl font-bold">Upload Marks & Finalists</h2>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Assign marks to teams and mark them as finalists. Changes reflect on Participants & Finalists pages.
                </p>

                <div className="mb-4">
                  <Input
                    placeholder="Search by Team ID or Team Name..."
                    value={marksSearch}
                    onChange={(e) => setMarksSearch(e.target.value)}
                    className="max-w-md"
                  />
                </div>

                <div className="space-y-3 max-h-[600px] overflow-y-auto">
                  {teams
                    .filter((t) => {
                      const q = marksSearch.toLowerCase();
                      return matchesTeamSearch(t, q);
                    })
                    .sort((a, b) => {
                      const aMarks = a.marks ?? -1;
                      const bMarks = b.marks ?? -1;
                      return bMarks - aMarks;
                    })
                    .map((team) => {
                      const submissions = getTeamSubmissions(team);
                      return (
                        <div key={team.id} className="p-4 border rounded-lg space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-bold text-sm sm:text-base">
                                {team.team_id} — {team.team_name}
                              </p>
                              <p className="text-xs text-muted-foreground">Leader: {team.team_leader}</p>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {team.marks !== null && (
                                <span className="text-xs font-mono bg-primary/10 text-primary px-2 py-1 rounded">
                                  Marks: {team.marks}
                                </span>
                              )}
                              {team.is_finalist && (
                                <span className="text-xs bg-accent/10 text-accent px-2 py-1 rounded font-semibold">
                                  Finalist
                                </span>
                              )}
                              {submissions.length > 0 && (
                                <span className="text-xs bg-secondary/10 text-secondary px-2 py-1 rounded">PPT ✓</span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-end gap-3">
                            <div className="flex-1 min-w-[120px] max-w-[200px]">
                              <label className="text-xs text-muted-foreground mb-1 block">Marks</label>
                              <Input
                                type="number"
                                placeholder="Enter marks"
                                defaultValue={team.marks ?? ""}
                                id={`marks-${team.id}`}
                                min={0}
                                max={100}
                              />
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer pb-2">
                              <input
                                type="checkbox"
                                defaultChecked={team.is_finalist || false}
                                id={`finalist-${team.id}`}
                                className="w-4 h-4 rounded border-border"
                              />
                              <span className="text-sm">Finalist</span>
                            </label>
                            <Button
                              size="sm"
                              onClick={async () => {
                                const marksVal = (document.getElementById(`marks-${team.id}`) as HTMLInputElement)
                                  .value;
                                const isFinalist = (document.getElementById(`finalist-${team.id}`) as HTMLInputElement)
                                  .checked;
                                const marks = marksVal.trim() !== "" ? parseInt(marksVal) : null;
                                const { error } = await supabase
                                  .from("teams")
                                  .update({ marks, is_finalist: isFinalist })
                                  .eq("id", team.id);
                                if (error) {
                                  toast({ title: "Error", description: error.message, variant: "destructive" });
                                } else {
                                  toast({ title: "Saved", description: `Marks updated for ${team.team_id}` });
                                  fetchTeams();
                                }
                              }}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  {teams.length === 0 && <p className="text-center text-muted-foreground py-8">No teams found</p>}
                </div>

                {/* Bulk actions */}
                <div className="mt-6 pt-4 border-t space-y-3">
                  <h3 className="font-semibold text-sm">Bulk Actions</h3>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const teamsWithSubmissions = teams.filter(
                          (t) => getTeamSubmissions(t).length > 0 && !t.is_finalist,
                        );
                        if (teamsWithSubmissions.length === 0) {
                          toast({ title: "Info", description: "No new teams with submissions to mark as finalists" });
                          return;
                        }
                        if (
                          !(await confirmDialog(
                            `Mark ${teamsWithSubmissions.length} teams with submissions as finalists?`,
                          ))
                        )
                          return;
                        for (const t of teamsWithSubmissions) {
                          await supabase.from("teams").update({ is_finalist: true }).eq("id", t.id);
                        }
                        toast({
                          title: "Done",
                          description: `${teamsWithSubmissions.length} teams marked as finalists`,
                        });
                        fetchTeams();
                      }}
                    >
                      Mark all submitted teams as Finalists
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const marksData = teams.map((t) =>
                          [t.team_id, t.team_name, t.marks ?? "", t.is_finalist ? "Yes" : "No"].map(csvCell).join(","),
                        );
                        const csv = ["Team ID,Team Name,Marks,Finalist", ...marksData].join("\n");
                        const blob = new Blob([csv], { type: "text/csv" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `marks-${new Date().toISOString().split("T")[0]}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                        toast({ title: "Exported", description: "Marks CSV downloaded" });
                      }}
                    >
                      <FileDown className="h-4 w-4 mr-1" /> Export Marks CSV
                    </Button>
                  </div>
                </div>
              </Card>
            </TabsContent>

            {/* THEMES TAB */}
            <TabsContent value="themes" className="space-y-5">
              <Card className="coordinator-card p-6">
                <div className="mb-5">
                  <h2 className="text-2xl font-bold tracking-tight">Add New Theme</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Create a theme with exactly three complete problem statements. These details appear on the public
                    themes page and in its downloadable PDF.
                  </p>
                </div>
                <form onSubmit={handleAddTheme} className="space-y-5">
                  <Input name="title" placeholder="Theme Title" required />
                  <Textarea name="description" placeholder="Theme description" rows={3} required />
                  <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.035] p-3 sm:p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-cyan-400">Exactly three problem statements</h3>
                      <span className="text-[10px] font-bold tracking-[0.18em] text-cyan-400">REQUIRED FORMAT</span>
                    </div>
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="space-y-2.5 rounded-lg border border-border/80 bg-background/50 p-3">
                        <p className="text-[10px] font-bold tracking-[0.2em] text-cyan-400">
                          {String(n).padStart(2, "0")}
                        </p>
                        <Input name={`ps${n}_title`} placeholder="Problem Statement Title" required />
                        <Textarea name={`ps${n}_description`} placeholder="Description" rows={2} required />
                        <Textarea name={`ps${n}_direction`} placeholder="Expected Direction" rows={2} required />
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Theme Icon</label>
                    <FileUploadField
                      name="theme_icon"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                      label="Choose image file (PNG, JPG, WebP, GIF or SVG)"
                    />
                    <p className="text-xs text-muted-foreground">
                      If no icon is uploaded or it cannot load, the page automatically uses a built-in icon.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Display Order</label>
                    <Input name="display_order" type="number" placeholder="Display Order" defaultValue="0" />
                  </div>
                  <Button type="submit" className="w-full">
                    Add Theme
                  </Button>
                </form>
              </Card>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">All Themes ({themes.length})</h2>
                <div className="space-y-5">
                  {themes.map((theme) => (
                    <div key={theme.id} className="p-4 border rounded-lg">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="text-xl font-bold">{theme.title}</h3>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingTheme(editingTheme === theme.id ? null : theme.id)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleDeleteTheme(theme.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      {editingTheme === theme.id ? (
                        <div className="space-y-3">
                          <Textarea
                            defaultValue={theme.description}
                            id={`theme-desc-${theme.id}`}
                            rows={3}
                            placeholder="Theme description"
                          />
                          {[0, 1, 2].map((i) => {
                            const current = parseThemeStatements(theme.problem_statement)[i] || {
                              title: "",
                              description: "",
                              expectedDirection: "",
                            };
                            return (
                              <div key={i} className="space-y-2 rounded-lg border p-3">
                                <p className="text-xs font-bold tracking-widest text-cyan-500">
                                  {String(i + 1).padStart(2, "0")}
                                </p>
                                <Input
                                  defaultValue={current.title}
                                  id={`theme-ps-${theme.id}-${i}-title`}
                                  placeholder="Problem Statement Title"
                                />
                                <Textarea
                                  defaultValue={current.description}
                                  id={`theme-ps-${theme.id}-${i}-description`}
                                  rows={2}
                                  placeholder="Description"
                                />
                                <Textarea
                                  defaultValue={current.expectedDirection}
                                  id={`theme-ps-${theme.id}-${i}-direction`}
                                  rows={2}
                                  placeholder="Expected Direction"
                                />
                              </div>
                            );
                          })}
                          <Button
                            size="sm"
                            onClick={() => {
                              const desc = (document.getElementById(`theme-desc-${theme.id}`) as HTMLTextAreaElement)
                                .value;
                              const statements = [0, 1, 2].map((i) => ({
                                title: (
                                  document.getElementById(`theme-ps-${theme.id}-${i}-title`) as HTMLInputElement
                                ).value.trim(),
                                description: (
                                  document.getElementById(
                                    `theme-ps-${theme.id}-${i}-description`,
                                  ) as HTMLTextAreaElement
                                ).value.trim(),
                                expectedDirection: (
                                  document.getElementById(`theme-ps-${theme.id}-${i}-direction`) as HTMLTextAreaElement
                                ).value.trim(),
                              }));
                              handleUpdateTheme(theme.id, desc, JSON.stringify(statements));
                            }}
                          >
                            Save Changes
                          </Button>
                        </div>
                      ) : (
                        <div>
                          <p className="text-muted-foreground mb-3">{theme.description}</p>
                          <div className="grid gap-3">
                            {parseThemeStatements(theme.problem_statement).map((ps, i) => (
                              <div key={i} className="rounded-lg border border-cyan-500/20 bg-cyan-500/[0.03] p-3">
                                <p className="mb-1 text-xs font-bold tracking-widest text-cyan-500">
                                  PROBLEM STATEMENT {String(i + 1).padStart(2, "0")}
                                </p>
                                <h4 className="font-semibold">{ps.title || `Problem Statement ${i + 1}`}</h4>
                                {ps.description && (
                                  <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                                    {ps.description}
                                  </p>
                                )}
                                {ps.expectedDirection && (
                                  <div className="mt-3 border-t pt-2">
                                    <p className="mb-1 text-xs font-semibold text-cyan-500">EXPECTED DIRECTION</p>
                                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                                      {ps.expectedDirection}
                                    </p>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>

            {/* SPONSORS TAB */}
            <TabsContent value="sponsors" className="space-y-5">
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Add New Sponsor</h2>
                <form onSubmit={handleAddSponsor} className="space-y-5">
                  <Input name="name" placeholder="Sponsor Name" required />
                  <FileUploadField name="sponsor_logo" accept="image/*" required label="Sponsor Logo" />
                  <Input name="website_url" placeholder="Website URL (optional)" />
                  <Input name="tier" placeholder="Tier (e.g., gold, silver, bronze)" defaultValue="gold" />
                  <Input name="display_order" type="number" placeholder="Display Order" defaultValue="0" />
                  <Button type="submit" className="w-full">
                    Add Sponsor
                  </Button>
                </form>
              </Card>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">All Sponsors ({sponsors.length})</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sponsors.map((sponsor) => (
                    <div key={sponsor.id} className="border rounded-lg p-4 flex gap-4 items-center">
                      <ResilientImage src={sponsor.logo_url} alt={sponsor.name} className="w-16 h-16 object-contain rounded" />
                      <div className="flex-1">
                        <p className="font-bold">{sponsor.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{sponsor.tier}</p>
                      </div>
                      <Button variant="destructive" size="sm" onClick={() => handleDeleteSponsor(sponsor.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>

            {/* ANNOUNCEMENTS TAB */}
            <TabsContent value="announcements" className="space-y-5">
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Add Announcement</h2>
                <form onSubmit={handleAddAnnouncement} className="space-y-5">
                  <Input name="title" placeholder="Announcement Title" required />
                  <Textarea name="description" placeholder="Description" rows={3} required />
                  <div className="grid grid-cols-2 gap-4">
                    <Input name="date" placeholder="Date label (e.g., Nov 2026)" />
                    <Input name="display_order" type="number" placeholder="Display Order" defaultValue="0" />
                  </div>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" name="highlight" />
                    <span className="text-sm">Highlight (featured)</span>
                  </label>
                  <Button type="submit" className="w-full">
                    Add Announcement
                  </Button>
                </form>
              </Card>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">All Announcements ({announcements.length})</h2>
                <div className="space-y-3">
                  {announcements.map((ann) => (
                    <div
                      key={ann.id}
                      className={`p-4 border rounded-lg ${ann.highlight ? "border-accent/40 bg-accent/5" : ""}`}
                    >
                      {editingAnnouncement === ann.id ? (
                        <div className="space-y-2">
                          <Input id={`ann-title-${ann.id}`} defaultValue={ann.title} placeholder="Title" />
                          <Textarea
                            id={`ann-desc-${ann.id}`}
                            defaultValue={ann.description}
                            rows={3}
                            placeholder="Description"
                          />
                          <label className="flex items-center gap-2">
                            <input type="checkbox" id={`ann-hl-${ann.id}`} defaultChecked={ann.highlight} />
                            <span className="text-sm">Highlight</span>
                          </label>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => {
                                const title = (document.getElementById(`ann-title-${ann.id}`) as HTMLInputElement)
                                  .value;
                                const desc = (document.getElementById(`ann-desc-${ann.id}`) as HTMLTextAreaElement)
                                  .value;
                                const hl = (document.getElementById(`ann-hl-${ann.id}`) as HTMLInputElement).checked;
                                handleUpdateAnnouncement(ann.id, title, desc, hl);
                              }}
                            >
                              Save
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setEditingAnnouncement(null)}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-bold">
                              {ann.title}{" "}
                              {ann.highlight && <span className="text-xs text-accent ml-1">⭐ Featured</span>}
                            </p>
                            <p className="text-sm text-muted-foreground mt-1">{ann.description}</p>
                            {ann.date && <p className="text-xs text-muted-foreground mt-1">{ann.date}</p>}
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <Button size="sm" variant="outline" onClick={() => setEditingAnnouncement(ann.id)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => handleDeleteAnnouncement(ann.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {announcements.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No announcements yet</p>
                  )}
                </div>
              </Card>
              <AnnouncementsManager />
            </TabsContent>

            {/* JUDGES TAB */}
            <TabsContent value="judges" className="space-y-5">
              <EvaluationCorrections />
              <JudgePanelAdmin />
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Add New Judge</h2>
                <form onSubmit={handleAddJudge} className="space-y-5">
                  <Input name="name" placeholder="Judge Name" required />
                  <Input name="title" placeholder="Title/Position" required />
                  <FileUploadField name="judge_photo" accept="image/*" required label="Judge Photo" />
                  <Textarea name="bio" placeholder="Bio (optional)" rows={3} />
                  <Input name="linkedin_url" placeholder="LinkedIn URL (optional)" />
                  <Input name="display_order" type="number" placeholder="Display Order" defaultValue="0" />
                  <Button type="submit" className="w-full">
                    Add Judge
                  </Button>
                </form>
              </Card>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">All Judges ({judges.length})</h2>
                <div className="space-y-3">
                  {judges.map((judge) => (
                    <div key={judge.id} className="flex justify-between items-center p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        {judge.photo_url && (
                          <ResilientImage src={judge.photo_url} alt={judge.name} className="w-10 h-10 rounded-full object-cover" />
                        )}
                        <div>
                          <p className="font-bold">{judge.name}</p>
                          <p className="text-sm text-muted-foreground">{judge.title}</p>
                        </div>
                      </div>
                      <Button variant="destructive" size="sm" onClick={() => handleDeleteJudge(judge.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>

            {/* MENTORS TAB */}
            <TabsContent value="mentors" className="space-y-5">
              <CoordinatorsManager />
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Add New Organiser</h2>
                <form onSubmit={handleAddMentor} className="space-y-5">
                  <Input name="name" placeholder="Organiser Name" required />
                  <Input name="expertise" placeholder="Expertise" required />
                  <FileUploadField name="mentor_photo" accept="image/*" required label="Organiser Photo" />
                  <Textarea name="bio" placeholder="Bio (optional)" rows={3} />
                  <Input name="linkedin_url" placeholder="LinkedIn URL (optional)" />
                  <Input name="display_order" type="number" placeholder="Display Order" defaultValue="0" />
                  <Button type="submit" className="w-full">
                    Add Organiser
                  </Button>
                </form>
              </Card>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">All Organisers ({mentors.length})</h2>
                <div className="space-y-3">
                  {mentors.map((mentor) => (
                    <div key={mentor.id} className="flex justify-between items-center p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        {mentor.photo_url && (
                          <ResilientImage
                            src={mentor.photo_url}
                            alt={mentor.name}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        )}
                        <div>
                          <p className="font-bold">{mentor.name}</p>
                          <p className="text-sm text-muted-foreground">{mentor.expertise}</p>
                        </div>
                      </div>
                      <Button variant="destructive" size="sm" onClick={() => handleDeleteMentor(mentor.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>

            {/* CERTIFICATES TAB (unified) */}
            <TabsContent value="certs" className="space-y-5">
              <CertificateQrGenerator members={memberCreds} />
              <Card className="coordinator-card p-6">
                <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                  <h2 className="text-2xl font-bold">Assigned Certificates</h2>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onClick={() =>
                        toast({
                          title: "Manual certificates only",
                          description:
                            'Certificates are never generated automatically — upload and assign each one in the "Member certificates" panel below.',
                        })
                      }
                    >
                      <RefreshCw className="mr-2 h-4 w-4" /> How certificates work
                    </Button>

                    <Button
                      variant="secondary"
                      disabled={bulkSending}
                      onClick={() => {
                        toast({
                          title: "Use the Certificate editor",
                          description:
                            'Bulk credential sending now requires admin OTP verification — open the "Member certificates" tab below to send.',
                        });
                      }}
                    >
                      <Mail className="mr-2 h-4 w-4" /> Send credentials (needs admin OTP)
                    </Button>
                  </div>
                </div>
                <Input
                  placeholder="Search by Team ID or Name..."
                  value={certSearch}
                  onChange={(e) => setCertSearch(e.target.value)}
                  className="mb-4"
                />
                <div className="space-y-3">
                  {(() => {
                    const q = certSearch.toLowerCase();
                    const generated = memberCreds
                      .filter((m: any) => m.certificate_url)
                      .filter(
                        (m: any) =>
                          !q ||
                          m.member_id?.toLowerCase().includes(q) ||
                          m.team_id?.toLowerCase().includes(q) ||
                          m.member_name?.toLowerCase().includes(q) ||
                          (teams.find((t: any) => t.team_id === m.team_id)?.team_name || "").toLowerCase().includes(q),
                      );
                    if (!generated.length) {
                      return (
                        <p className="text-muted-foreground">
                          No certificates generated yet. Generate them from the certificate editor below.
                        </p>
                      );
                    }
                    return generated.map((m: any) => {
                      const team = teams.find((t: any) => t.team_id === m.team_id);
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between p-3 border rounded-lg flex-wrap gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">
                              {m.member_name} <span className="font-mono text-xs text-primary">{m.member_id}</span>
                            </p>
                            <p className="text-sm text-muted-foreground truncate">
                              {team?.team_name || m.team_id} • Passcode:{" "}
                              <span className="font-mono">{m.member_passcode || "—"}</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <a href={m.certificate_url} target="_blank" rel="noreferrer">
                              <Button size="sm">View PDF</Button>
                            </a>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                try {
                                  await sendParticipantNotice('certificate', m.member_id, { resend: true });
                                  toast({ title: 'Certificate email accepted', description: m.member_email });
                                } catch (e: any) { toast({ title: 'Not sent', description: e.message, variant: 'destructive' }); }
                              }}
                            >
                              📧 Email
                            </Button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </Card>

              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Per-Member Certificates (Template + Verification QR)</h2>
                <CertificateManager onLookup={() => setActiveTab('emails')} />
              </Card>
            </TabsContent>

            {/* REFRESHMENTS TAB */}
            <TabsContent value="refreshments" className="space-y-5">
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Add New Refreshment</h2>
                <form onSubmit={handleAddRefreshment} className="space-y-5">
                  <Input name="name" placeholder="Item Name" required />
                  <Textarea name="description" placeholder="Short Description" rows={2} required />
                  <div className="grid grid-cols-2 gap-4">
                    <Input name="price" type="number" step="0.01" placeholder="Price (₹)" required />
                    <Input name="category" placeholder="Category" required />
                  </div>
                  <FileUploadField name="image_file" accept="image/*" required label="Item Image" />
                  <Input name="quantity_info" placeholder="Quantity Info" />
                  <Textarea name="details" placeholder="Details (one per line)" rows={3} />
                  <Input name="display_order" type="number" placeholder="Display Order" defaultValue="0" />
                  <Button type="submit" className="w-full">
                    Add Refreshment
                  </Button>
                </form>
              </Card>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">All Refreshments ({refreshments.length})</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {refreshments.map((item) => (
                    <div key={item.id} className="border rounded-lg p-4 flex gap-4">
                      <ResilientImage src={item.image_url} alt={item.name} className="w-24 h-24 object-cover rounded" />
                      <div className="flex-1">
                        <p className="font-bold">{item.name}</p>
                        <p className="text-sm text-muted-foreground">{item.description}</p>
                        <p className="text-sm font-semibold text-primary">₹{item.price}</p>
                      </div>
                      <Button variant="destructive" size="sm" onClick={() => handleDeleteRefreshment(item.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>

            {/* HIGHLIGHTS TAB */}
            <TabsContent value="highlights" className="space-y-5">
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Add Highlight</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const formData = new FormData(e.target as HTMLFormElement);
                    const { error } = await supabase.from("highlights").insert([
                      {
                        title: formData.get("title") as string,
                        description: formData.get("description") as string,
                        icon_name: (formData.get("icon_name") as string) || "Star",
                        color: (formData.get("color") as string) || "primary",
                        display_order: parseInt(formData.get("display_order") as string) || 0,
                        is_active: true,
                      },
                    ]);
                    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
                    else {
                      toast({ title: "Success", description: "Highlight added" });
                      (e.target as HTMLFormElement).reset();
                      fetchHighlights();
                    }
                  }}
                  className="space-y-5"
                >
                  <Input name="title" placeholder="Title" required />
                  <Textarea name="description" placeholder="Description" required />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Input
                      name="icon_name"
                      placeholder="Lucide Icon Name (e.g. Star, Rocket, Zap)"
                      defaultValue="Star"
                    />
                    <select
                      name="color"
                      className="px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm"
                    >
                      <option value="primary">Primary</option>
                      <option value="secondary">Secondary</option>
                      <option value="accent">Accent</option>
                    </select>
                    <Input name="display_order" type="number" placeholder="Display Order" defaultValue="0" />
                  </div>
                  <Button type="submit">Add Highlight</Button>
                </form>
              </Card>

              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">All Highlights ({highlights.length})</h2>
                <div className="space-y-3">
                  {highlights.map((h) => (
                    <div key={h.id} className="p-4 border rounded-lg flex justify-between items-start gap-4">
                      {editingHighlight === h.id ? (
                        <div className="flex-1 space-y-3">
                          <Input id={`hl-title-${h.id}`} defaultValue={h.title} placeholder="Title" />
                          <Textarea id={`hl-desc-${h.id}`} defaultValue={h.description} placeholder="Description" />
                          <div className="grid grid-cols-3 gap-2">
                            <Input id={`hl-icon-${h.id}`} defaultValue={h.icon_name} placeholder="Icon Name" />
                            <select
                              id={`hl-color-${h.id}`}
                              defaultValue={h.color}
                              className="px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm"
                            >
                              <option value="primary">Primary</option>
                              <option value="secondary">Secondary</option>
                              <option value="accent">Accent</option>
                            </select>
                            <Input id={`hl-order-${h.id}`} type="number" defaultValue={h.display_order} />
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={async () => {
                                const title = (document.getElementById(`hl-title-${h.id}`) as HTMLInputElement).value;
                                const description = (document.getElementById(`hl-desc-${h.id}`) as HTMLTextAreaElement)
                                  .value;
                                const icon_name = (document.getElementById(`hl-icon-${h.id}`) as HTMLInputElement)
                                  .value;
                                const color = (document.getElementById(`hl-color-${h.id}`) as HTMLSelectElement).value;
                                const display_order =
                                  parseInt((document.getElementById(`hl-order-${h.id}`) as HTMLInputElement).value) ||
                                  0;
                                const { error } = await supabase
                                  .from("highlights")
                                  .update({ title, description, icon_name, color, display_order })
                                  .eq("id", h.id);
                                if (error)
                                  toast({ title: "Error", description: error.message, variant: "destructive" });
                                else {
                                  toast({ title: "Success", description: "Updated" });
                                  setEditingHighlight(null);
                                  fetchHighlights();
                                }
                              }}
                            >
                              Save
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setEditingHighlight(null)}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex-1">
                            <p className="font-bold">{h.title}</p>
                            <p className="text-sm text-muted-foreground">{h.description}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              Icon: {h.icon_name} | Color: {h.color} | Order: {h.display_order} | Active:{" "}
                              {h.is_active ? "Yes" : "No"}
                            </p>
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            <Button size="sm" variant="outline" onClick={() => setEditingHighlight(h.id)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                const { error } = await supabase
                                  .from("highlights")
                                  .update({ is_active: !h.is_active })
                                  .eq("id", h.id);
                                if (!error) {
                                  toast({ title: "Success", description: h.is_active ? "Deactivated" : "Activated" });
                                  fetchHighlights();
                                }
                              }}
                            >
                              {h.is_active ? "Hide" : "Show"}
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={async () => {
                                if (!(await confirmDialog("Delete this highlight?"))) return;
                                const { error } = await supabase.from("highlights").delete().eq("id", h.id);
                                if (!error) {
                                  toast({ title: "Success", description: "Deleted" });
                                  fetchHighlights();
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                  {highlights.length === 0 && (
                    <p className="text-muted-foreground text-center py-4">No highlights yet. Add one above!</p>
                  )}
                </div>
              </Card>
            </TabsContent>
            {/* GALLERY TAB */}
            <TabsContent value="gallery" className="space-y-5">
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Upload Gallery Images</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Upload images directly from your device. They'll appear in the hexagonal gallery on the homepage.
                </p>
                <div>
                  <label className="flex flex-col items-center gap-3 px-6 py-8 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 hover:border-primary/60 hover:bg-primary/10 transition-all cursor-pointer group">
                    <ImagePlus className="w-8 h-8 text-primary/60 group-hover:text-primary transition-colors" />
                    <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                      {galleryUploading ? "Uploading..." : "Click to select images (multiple allowed)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      disabled={galleryUploading}
                      onChange={async (e) => {
                        const files = e.target.files;
                        if (!files || files.length === 0) return;
                        setGalleryUploading(true);
                        try {
                          for (let i = 0; i < files.length; i++) {
                            const url = await uploadToStorage(files[i], "gallery");
                            await supabase
                              .from("gallery_images")
                              .insert({ image_url: url, display_order: galleryImages.length + i });
                          }
                          toast({ title: "Success", description: `${files.length} image(s) uploaded` });
                          fetchGallery();
                        } catch (err: any) {
                          toast({ title: "Error", description: err.message, variant: "destructive" });
                        } finally {
                          setGalleryUploading(false);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </div>
              </Card>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Gallery Images ({galleryImages.length})</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {galleryImages.map((img) => (
                    <div key={img.id} className="relative group rounded-lg overflow-hidden border border-border">
                      <ResilientImage src={img.image_url} alt="Gallery" className="w-full h-32 object-cover" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-all flex items-center justify-center">
                        <Button
                          size="sm"
                          variant="destructive"
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={async () => {
                            if (!(await confirmDialog("Delete this image?"))) return;
                            const { error } = await supabase.from("gallery_images").delete().eq("id", img.id);
                            if (!error) {
                              toast({ title: "Deleted" });
                              fetchGallery();
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                {galleryImages.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No gallery images yet</p>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="engagement" className="space-y-5">
              <CoordinatorEngagementHub />
            </TabsContent>

            <TabsContent value="messages" className="space-y-5">
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Contact Messages ({contactMessages.length})</h2>
                <div className="space-y-3">
                  {contactMessages.map((msg) => (
                    <div key={msg.id} className="p-4 border rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold">{msg.name}</p>
                          <p className="text-sm text-muted-foreground">{msg.email}</p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ${msg.replied_at ? "border-primary/30 bg-primary/10 text-primary" : "border-destructive/30 bg-destructive/10 text-destructive"}`}
                          >
                            {msg.replied_at ? "Replied" : "Awaiting reply"}
                          </span>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {new Date(msg.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <p className="mt-2 text-sm text-foreground/[.08]">{msg.message}</p>
                      <div className="mt-3 flex flex-col sm:flex-row gap-2">
                        <Input
                          placeholder="Write a reply…"
                          value={replyDrafts[msg.id] || ""}
                          onChange={(e) => setReplyDrafts((d) => ({ ...d, [msg.id]: e.target.value }))}
                        />
                        <Button
                          disabled={replyingId === msg.id || !(replyDrafts[msg.id] || "").trim()}
                          onClick={() => sendContactReply(msg)}
                        >
                          <Mail className="mr-2 h-4 w-4" /> Reply
                        </Button>
                      </div>
                    </div>
                  ))}
                  {contactMessages.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No messages yet</p>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* EMAILS TAB */}
            <TabsContent value="emails" className="space-y-5">
              <ParticipantMailLookup />
              <EmailCampaigns />
              <ManualMailQueue />
              <Card className="coordinator-card p-6">
                <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                  <h2 className="text-2xl font-bold">Email Audit Log</h2>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const { data } = await supabase
                        .from("email_audit" as any)
                        .select("*")
                        .order("created_at", { ascending: false })
                        .limit(200);
                      (window as any).__emailAudit = data || [];
                      setEmailAuditRows((data as any) || []);
                      toast({ title: "Refreshed", description: `${data?.length || 0} rows` });
                    }}
                  >
                    Refresh
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mb-3">
                  End-to-end log of every email sent (OTP, registration, certificates, attendance pass, team finder).
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="text-left p-2">When</th>
                        <th className="text-left p-2">Template</th>
                        <th className="text-left p-2">Recipient</th>
                        <th className="text-left p-2">Subject</th>
                        <th className="text-left p-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(emailAuditRows || []).map((r: any) => (
                        <tr key={r.id} className="border-b border-border/40">
                          <td className="p-2 whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                          <td className="p-2 font-mono">{r.template}</td>
                          <td className="p-2">{r.recipient}</td>
                          <td className="p-2 truncate max-w-[260px]">{r.subject}</td>
                          <td className="p-2">
                            <span className={r.status === "sent" ? "text-green-500" : "text-destructive"}>
                              {r.status}
                            </span>
                            {r.error ? (
                              <span
                                className="block text-[10px] text-destructive/[.08] truncate max-w-[200px]"
                                title={r.error}
                              >
                                {r.error}
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                      {(!emailAuditRows || emailAuditRows.length === 0) && (
                        <tr>
                          <td colSpan={5} className="p-4 text-center text-muted-foreground">
                            Click Refresh to load the audit log.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Send Email to Participants</h2>
                <div className="space-y-5">
                  <Input
                    placeholder="Email Subject"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                  />
                  <Textarea
                    placeholder="Email message…"
                    value={emailContent}
                    onChange={(e) => setEmailContent(e.target.value)}
                    rows={6}
                  />
                  <div className="border rounded-lg p-4 max-h-60 overflow-y-auto">
                    <div className="flex justify-between items-center mb-3">
                      <p className="font-semibold text-sm">Select Recipients ({selectedEmails.size} selected)</p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const allEmails = new Set<string>();
                            teams.forEach((t: any) => {
                              const details = (t.member_details as any[]) || [];
                              details.forEach((d: any) => {
                                if (d.email) allEmails.add(d.email);
                              });
                              if (t.leader_email) allEmails.add(t.leader_email);
                            });
                            setSelectedEmails(allEmails);
                          }}
                        >
                          Select All
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setSelectedEmails(new Set())}>
                          Clear All
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      {(() => {
                        const emailList: { email: string; name: string }[] = [];
                        const seen = new Set<string>();
                        teams.forEach((t: any) => {
                          const details = (t.member_details as any[]) || [];
                          details.forEach((d: any) => {
                            if (d.email && !seen.has(d.email)) {
                              seen.add(d.email);
                              emailList.push({ email: d.email, name: d.name || "Unknown" });
                            }
                          });
                          if (t.leader_email && !seen.has(t.leader_email)) {
                            seen.add(t.leader_email);
                            emailList.push({ email: t.leader_email, name: t.team_leader });
                          }
                        });
                        return emailList.map((item) => (
                          <label
                            key={item.email}
                            className="flex items-center gap-2 text-sm py-1 cursor-pointer hover:bg-muted/30 rounded px-2"
                          >
                            <input
                              type="checkbox"
                              checked={selectedEmails.has(item.email)}
                              onChange={(e) => {
                                const next = new Set(selectedEmails);
                                if (e.target.checked) next.add(item.email);
                                else next.delete(item.email);
                                setSelectedEmails(next);
                              }}
                            />
                            <span className="font-medium">{item.name}</span>
                            <span className="text-muted-foreground">{item.email}</span>
                          </label>
                        ));
                      })()}
                    </div>
                  </div>
                  <Button
                    className="w-full"
                    disabled={emailSending || selectedEmails.size === 0 || !emailSubject.trim() || !emailContent.trim()}
                    onClick={async () => {
                      if (!(await confirmDialog(`Queue emails to ${selectedEmails.size} recipients through Brevo?`)))
                        return;
                      setEmailSending(true);
                      try {
                        const recipients = Array.from(selectedEmails).map((email) => {
                          const team = teams.find((t: any) => {
                            const details = (t.member_details as any[]) || [];
                            return details.some((d: any) => d.email === email) || t.leader_email === email;
                          });
                          const detail = team
                            ? ((team.member_details as any[]) || []).find((d: any) => d.email === email)
                            : null;
                          return { email, name: detail?.name || team?.team_leader || "Participant" };
                        });
                        const { data, error } = await supabase.functions.invoke("email-campaign", {
                          body: {
                            action: "create",
                            data: {
                              recipients,
                              subject: emailSubject,
                              content: emailContent,
                              kind: "participants",
                              rate_per_hour: 50,
                            },
                          },
                        });
                        if (error || data?.error) throw new Error(data?.error || error?.message);
                        window.dispatchEvent(new Event("email-campaign-created"));
                        toast({
                          title: "Campaign queued",
                          description: `${selectedEmails.size} recipients saved; check campaign history for outcomes.`,
                        });
                        setEmailSubject("");
                        setEmailContent("");
                        setSelectedEmails(new Set());
                      } catch (err: any) {
                        toast({ title: "Error", description: err.message, variant: "destructive" });
                      } finally {
                        setEmailSending(false);
                      }
                    }}
                  >
                    {emailSending ? "Sending..." : `Send to ${selectedEmails.size} Recipients`}
                  </Button>
                </div>
              </Card>
              <BulkCsvMailer />
            </TabsContent>

            {/* STAFF AUDIT TAB — every team-manager action (team edits, message replies) is logged here */}
            <TabsContent value="audit" className="space-y-5">
              <Card className="coordinator-card p-6">
                <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                  <div>
                    <h2 className="text-xl font-bold">Staff Audit Log ({auditLogs.length})</h2>
                    <p className="text-xs text-muted-foreground">
                      Actions performed by team managers — who did what, and when.
                    </p>
                  </div>
                  <Button variant="outline" onClick={fetchAudit}>
                    <RefreshCw className="mr-2 h-4 w-4" /> Refresh
                  </Button>
                </div>
                <div className="space-y-2 max-h-[70vh] overflow-y-auto">
                  {auditLogs.map((a) => (
                    <div key={a.id} className="p-3 border rounded-lg text-sm">
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="font-medium">
                          {a.staff_name || a.staff_email}
                          <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary align-middle">
                            {a.action === "edit_team"
                              ? "Edited team"
                              : a.action === "reply_message"
                                ? "Replied to message"
                                : a.action}
                          </span>
                        </p>
                        <span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {a.staff_email} • {a.entity_type}
                        {a.entity_ref ? `: ${a.entity_ref}` : ""}
                      </p>
                      {a.action === "edit_team" && a.details && (
                        <div className="mt-1.5 text-xs text-muted-foreground space-y-0.5">
                          {a.details.before?.team_name !== a.details.after?.team_name && (
                            <p>
                              Name: <span className="line-through">{a.details.before?.team_name || "—"}</span> →{" "}
                              <span className="text-foreground">{a.details.after?.team_name || "—"}</span>
                            </p>
                          )}
                          {a.details.before?.team_leader !== a.details.after?.team_leader && (
                            <p>
                              Leader: <span className="line-through">{a.details.before?.team_leader || "—"}</span> →{" "}
                              <span className="text-foreground">{a.details.after?.team_leader || "—"}</span>
                            </p>
                          )}
                          {(a.details.before?.room_number || a.details.after?.room_number) &&
                            a.details.before?.room_number !== a.details.after?.room_number && (
                              <p>
                                Room: <span className="line-through">{a.details.before?.room_number || "—"}</span> →{" "}
                                <span className="text-foreground">{a.details.after?.room_number || "—"}</span>
                              </p>
                            )}
                        </div>
                      )}
                      {a.action === "reply_message" && a.details?.reply_preview && (
                        <p className="mt-1.5 text-xs text-muted-foreground italic">“{a.details.reply_preview}”</p>
                      )}
                    </div>
                  ))}
                  {!auditLogs.length && (
                    <p className="text-sm text-muted-foreground text-center py-6">No staff actions logged yet.</p>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* ANALYTICS TAB */}
            <TabsContent value="analytics" className="space-y-5">
              <FeatureControlPanel />
              <CoordinatorTools isSuper />
              <ActivityLog />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-primary">{teams.length}</p>
                  <p className="text-sm text-muted-foreground mt-1">Total Teams</p>
                </Card>
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-secondary">
                    {teams.reduce((acc, t) => acc + 1 + (t.team_members?.length || 0), 0)}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">Total Participants</p>
                </Card>
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-accent">{teams.filter((t: any) => t.is_finalist).length}</p>
                  <p className="text-sm text-muted-foreground mt-1">Finalists</p>
                </Card>
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-destructive">
                    {
                      teams.filter((t: any) => {
                        const details = (t.member_details as any[]) || [];
                        return details[0]?.submissions?.length > 0;
                      }).length
                    }
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">Teams with Submissions</p>
                </Card>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-primary">{attendanceSessions.length}</p>
                  <p className="text-sm text-muted-foreground mt-1">Attendance Sessions</p>
                </Card>
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-secondary">{sponsors.length}</p>
                  <p className="text-sm text-muted-foreground mt-1">Sponsors</p>
                </Card>
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-accent">{galleryImages.length}</p>
                  <p className="text-sm text-muted-foreground mt-1">Gallery Images</p>
                </Card>
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-primary">{feedbackData.length}</p>
                  <p className="text-sm text-muted-foreground mt-1">Feedback Responses</p>
                </Card>
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-secondary">{teamSubmissions.length}</p>
                  <p className="text-sm text-muted-foreground mt-1">PPT Submissions</p>
                </Card>
                <Card className="coordinator-card p-6 text-center">
                  <p className="text-3xl font-bold text-primary">
                    {contactMessages.filter((m: any) => !m.replied_at).length}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">Messages Awaiting Reply</p>
                </Card>
              </div>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Marks Distribution</h2>
                <div className="space-y-2">
                  {(() => {
                    const teamsWithMarks = teams.filter((t) => t.marks !== null && t.marks !== undefined);
                    const sorted = [...teamsWithMarks].sort((a, b) => (b.marks || 0) - (a.marks || 0));
                    const maxMarks = sorted[0]?.marks || 100;
                    return sorted.slice(0, 15).map((t, i) => (
                      <div key={t.id} className="flex items-center gap-3">
                        <span className="text-xs font-mono text-muted-foreground w-6 text-right">{i + 1}</span>
                        <span className="text-sm font-medium w-32 truncate">{t.team_name}</span>
                        <div className="flex-1 h-6 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${((t.marks || 0) / maxMarks) * 100}%`,
                              background: `linear-gradient(90deg, hsl(var(--primary)), hsl(var(--accent)))`,
                            }}
                          />
                        </div>
                        <span className="text-sm font-bold text-primary w-10 text-right">{t.marks}</span>
                      </div>
                    ));
                  })()}
                  {teams.filter((t) => t.marks !== null).length === 0 && (
                    <p className="text-center text-muted-foreground py-4">No marks assigned yet</p>
                  )}
                </div>
              </Card>
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Registration Timeline</h2>
                <div className="space-y-1">
                  {(() => {
                    const byDate: Record<string, number> = {};
                    teams.forEach((t) => {
                      const d = new Date(t.created_at).toLocaleDateString();
                      byDate[d] = (byDate[d] || 0) + 1;
                    });
                    const entries = Object.entries(byDate).sort(
                      (a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime(),
                    );
                    const maxCount = Math.max(...entries.map((e) => e[1]), 1);
                    return entries.map(([date, count]) => (
                      <div key={date} className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-24">{date}</span>
                        <div className="flex-1 h-5 rounded bg-muted overflow-hidden">
                          <div
                            className="h-full rounded"
                            style={{ width: `${(count / maxCount) * 100}%`, background: "hsl(var(--secondary))" }}
                          />
                        </div>
                        <span className="text-xs font-bold text-secondary w-8 text-right">{count}</span>
                      </div>
                    ));
                  })()}
                </div>
              </Card>
            </TabsContent>

            {/* FEEDBACK TAB */}
            <TabsContent value="feedback" className="space-y-5">
              <Card className="coordinator-card p-6">
                <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                  <h2 className="text-2xl font-bold">Feedback Responses ({feedbackData.length})</h2>
                  {feedbackData.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const headers = [
                            "Name",
                            "Team ID",
                            "Rating",
                            "Experience",
                            "Suggestions",
                            "Would Recommend",
                            "Submitted At",
                          ];
                          const clean = csvCell;
                          const rows = feedbackData.map((f: any) => [
                            f.name,
                            f.team_id,
                            f.rating,
                            f.experience,
                            f.suggestions,
                            f.would_recommend ? "Yes" : "No",
                            f.created_at,
                          ]);
                          const url = URL.createObjectURL(
                            new Blob([[headers, ...rows].map((row) => row.map(clean).join(",")).join("\n")], {
                              type: "text/csv",
                            }),
                          );
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `feedback-${new Date().toISOString().split("T")[0]}.csv`;
                          a.click();
                          URL.revokeObjectURL(url);
                          toast({ title: "Exported", description: "Feedback CSV downloaded" });
                        }}
                      >
                        <FileDown className="mr-2 h-4 w-4" /> Export CSV
                      </Button>
                      <div className="flex items-center gap-2">
                        <Star className="w-5 h-5 fill-accent text-accent" />
                        <span className="text-lg font-bold text-accent">
                          {(
                            feedbackData.reduce((acc: number, f: any) => acc + (f.rating || 0), 0) / feedbackData.length
                          ).toFixed(1)}
                        </span>
                        <span className="text-sm text-muted-foreground">avg</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                  <Card className="coordinator-card p-4 text-center bg-muted/30">
                    <p className="text-2xl font-bold text-secondary">
                      {feedbackData.filter((f: any) => f.would_recommend).length}
                    </p>
                    <p className="text-xs text-muted-foreground">Would Recommend</p>
                  </Card>
                  <Card className="coordinator-card p-4 text-center bg-muted/30">
                    <p className="text-2xl font-bold text-accent">
                      {feedbackData.filter((f: any) => f.rating >= 4).length}
                    </p>
                    <p className="text-xs text-muted-foreground">Rated 4+ Stars</p>
                  </Card>
                  <Card className="coordinator-card p-4 text-center bg-muted/30">
                    <p className="text-2xl font-bold text-primary">
                      {feedbackData.filter((f: any) => f.suggestions).length}
                    </p>
                    <p className="text-xs text-muted-foreground">With Suggestions</p>
                  </Card>
                </div>
                <div className="space-y-3">
                  {feedbackData.map((f: any) => (
                    <div key={f.id} className="p-4 border rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold">{f.name}</p>
                          <div className="flex gap-0.5 mt-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                size={14}
                                className={s <= f.rating ? "fill-accent text-accent" : "text-muted-foreground/30"}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {new Date(f.created_at).toLocaleDateString()}
                          </span>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={async () => {
                              if (!(await confirmDialog("Delete this feedback?"))) return;
                              await supabase
                                .from("feedback" as any)
                                .delete()
                                .eq("id", f.id);
                              fetchFeedback();
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      {f.team_id && <p className="text-xs text-muted-foreground mt-1">Team: {f.team_id}</p>}
                      {f.experience && <p className="text-sm mt-2 text-foreground/[.08]">{f.experience}</p>}
                      {f.suggestions && <p className="text-sm mt-1 text-accent/[.08] italic">💡 {f.suggestions}</p>}
                      <p className="text-xs mt-1">
                        {f.would_recommend ? "✅ Would recommend" : "❌ Would not recommend"}
                      </p>
                    </div>
                  ))}
                  {feedbackData.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No feedback received yet</p>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* RESOURCES TAB */}
            <TabsContent value="resources" className="space-y-5">
              <ResourceCardsManager />
            </TabsContent>

            {/* BROADCAST STAFF ACCESS */}
            <TabsContent value="broadcast" className="space-y-5">
              <BroadcastStaffManager />
              <BroadcastCameraManager />
            </TabsContent>

            {/* ADMIN TAB */}
            <TabsContent value="admin" className="space-y-5">
              <RegistrationControl />
              <CourseManager />
              <TeamManagerAccess />
              {portal === "coordinator" && <SystemReset />}
              <Card className="coordinator-card p-6">
                <h2 className="text-2xl font-bold mb-4">Add New Admin / Portal Access</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Enter their email to send an OTP. Once verified, they'll have portal access.
                </p>
                <div className="flex gap-3">
                  <Input
                    placeholder="Email address"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="flex-1"
                  />
                  <Button onClick={handleAddAdmin} disabled={adminLoading}>
                    {adminLoading ? "Sending..." : "Send OTP Invite"}
                  </Button>
                </div>
              </Card>
            </TabsContent>
          </div>
        </Tabs>
      </div>

      {/* ================================================================
          MOBILE QUICK ACTION BAR
          No horizontal scrolling. Five fixed-width slots; the fifth
          opens the full sidebar so every feature remains reachable.
          ================================================================ */}
      <nav className="mobile-quick-dock lg:hidden" aria-label="Dashboard quick navigation">
        <div className="mobile-quick-dock__bar">
          {(
            [
              { value: "teams", label: "Teams", icon: Users },
              { value: "lookup", label: "Lookup", icon: Search },
              { value: "attendance", label: "Scan", icon: ScanLine, featured: true },
              { value: "messages", label: "Messages", icon: MessageSquare },
              { value: "admin", label: "Admin", icon: ShieldCheck },
            ] as { value: string; label: string; icon: any; featured?: boolean }[]
          )
            .filter((item) => NAV_ITEMS.some((n) => n.value === item.value))
            .map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.value);
                    setMobileSidebarOpen(false);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  aria-current={active ? "page" : undefined}
                  className={`mobile-quick-dock__item ${item.featured ? "mobile-quick-dock__item--featured" : ""} ${active ? "is-active" : ""}`}
                >
                  {item.featured ? (
                    <span className="mobile-quick-dock__scan-ring">
                      <Icon className="h-6 w-6" strokeWidth={1.8} />
                    </span>
                  ) : (
                    <span className="mobile-quick-dock__icon-wrap">
                      <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.1 : 1.8} />
                      {item.value === "messages" && contactMessages.length > 0 && (
                        <span className="mobile-nav-count">
                          {contactMessages.length > 99 ? "99+" : contactMessages.length}
                        </span>
                      )}
                    </span>
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
        </div>
      </nav>

      {/* Regeneration confirmation + receipt */}
      <AnimatePresence>
        {qrConfirmOpen && qrLastRun && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black z-50"
              onClick={() => setQrConfirmOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-primary/30 bg-card p-6 text-center"
            >
              <QrCode className="mx-auto mb-3 h-10 w-10 text-primary" />
              <h3 className="text-xl font-bold">Entry QRs regenerated</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Signed off by <span className="font-mono text-primary">{qrLastRun.operator}</span>
              </p>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl border p-3">
                  <p className="text-2xl font-bold">{qrLastRun.regenerated}</p>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">IDs changed</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-2xl font-bold">{qrLastRun.sent}</p>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Emailed</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-2xl font-bold text-destructive">{qrLastRun.failed}</p>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Failed</p>
                </div>
              </div>
              <Button className="mt-6 w-full" onClick={() => setQrConfirmOpen(false)}>
                Done
              </Button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Document Preview Modal */}
      <AnimatePresence>
        {previewUrl && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black z-50"
              onClick={() => setPreviewUrl(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-4 md:inset-12 z-50 bg-card rounded-2xl border border-primary/30 overflow-hidden flex flex-col"
            >
              <div className="flex justify-between items-center p-4 border-b border-border">
                <h3 className="font-bold text-lg">Document Preview</h3>
                <div className="flex gap-2">
                  <a href={previewUrl} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline">
                      Open in New Tab
                    </Button>
                  </a>
                  <Button size="sm" variant="ghost" onClick={() => setPreviewUrl(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="flex-1">
                {previewUrl.endsWith(".pdf") || previewUrl.includes(".pdf") ? (
                  <iframe src={previewUrl} className="w-full h-full border-0" title="Document Preview" />
                ) : (
                  <div className="flex items-center justify-center h-full p-8">
                    <div className="text-center">
                      <p className="text-muted-foreground mb-4">PPT/PPTX files cannot be previewed inline.</p>
                      <a href={previewUrl} target="_blank" rel="noreferrer">
                        <Button>Download to View</Button>
                      </a>
                    </div>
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

function BroadcastStaffManager() {
  const { toast } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("");
  // Keep the form state setter distinct from the async role-update action below.
  // This prevents a duplicate `setRole` declaration in this component scope.
  const [selectedRole, setSelectedRole] = useState("director");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data, error } = await supabase
      .from("broadcast_staff" as any)
      .select("id,email,label,role,enabled,created_at")
      .order("email");
    if (error) toast({ title: "Broadcast staff load failed", description: error.message, variant: "destructive" });
    else setRows(data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const grant = async () => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      toast({ title: "Enter a valid email", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.rpc("manage_broadcast_staff" as any, {
        _email: clean,
        _label: label.trim() || clean.split("@")[0],
        _role: selectedRole,
        _enabled: true,
      });
      if (error) throw error;
      toast({
        title: "Broadcast access granted",
        description: `${clean} • ${BROADCAST_ROLES.find((r) => r.key === selectedRole)?.label}`,
      });
      setEmail("");
      setLabel("");
      setSelectedRole("director");
      await load();
    } catch (e: any) {
      toast({
        title: "Could not grant broadcast access",
        description: e?.message || "Try again",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const setEnabled = async (row: any, enabled: boolean) => {
    const { error } = await supabase.rpc("manage_broadcast_staff" as any, {
      _email: row.email,
      _label: row.label,
      _role: row.role,
      _enabled: enabled,
    });
    if (error) toast({ title: "Access update failed", description: error.message, variant: "destructive" });
    else {
      toast({ title: enabled ? "Access enabled" : "Access disabled" });
      load();
    }
  };

  const updateBroadcastRole = async (row: any, nextRole: string) => {
    const { error } = await supabase.rpc("manage_broadcast_staff" as any, {
      _email: row.email,
      _label: row.label,
      _role: nextRole,
      _enabled: row.enabled,
    });
    if (error) toast({ title: "Role update failed", description: error.message, variant: "destructive" });
    else load();
  };

  return (
    <div className="space-y-5">
      <Card className="coordinator-card p-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Radio className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold">Aarambhathon Broadcast Access</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Grant broadcast staff a role. They can then sign in at /directors-coordinator-manager using the email
            verification code.
          </p>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-[1.3fr_1fr_220px_auto]">
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="director@example.com"
            type="email"
          />
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Display name (optional)" />
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {BROADCAST_ROLES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label} — {r.hint}
              </option>
            ))}
          </select>
          <Button onClick={grant} disabled={busy}>
            {busy ? "Granting…" : "Grant access"}
          </Button>
        </div>
      </Card>

      <Card className="coordinator-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border p-5">
          <div>
            <h3 className="font-bold">Broadcast staff</h3>
            <p className="text-xs text-muted-foreground">Only enabled members can request broadcast OTPs.</p>
          </div>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/30 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="p-4">Staff</th>
                <th className="p-4">Role</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="p-4">
                    <div className="font-medium">{row.label || row.email.split("@")[0]}</div>
                    <div className="text-xs text-muted-foreground">{row.email}</div>
                  </td>
                  <td className="p-4">
                    <select
                      value={row.role}
                      onChange={(e) => updateBroadcastRole(row, e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {BROADCAST_ROLES.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-4">
                    {row.enabled ? (
                      <span className="text-emerald-600">Enabled</span>
                    ) : (
                      <span className="text-muted-foreground">Disabled</span>
                    )}
                  </td>
                  <td className="p-4 text-right">
                    <Button
                      size="sm"
                      variant={row.enabled ? "outline" : "default"}
                      onClick={() => setEnabled(row, !row.enabled)}
                    >
                      {row.enabled ? "Disable" : "Enable"}
                    </Button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={4} className="p-10 text-center text-sm text-muted-foreground">
                    No broadcast staff yet. Add the first director above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default CoordinatorDashboard;
