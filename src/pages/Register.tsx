import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Users, CheckCircle, Camera, CreditCard, Lock } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useRegistrationOpen } from "@/hooks/use-registration-open";
import LaserFlow from "@/components/LaserFlow";
import { motion } from "framer-motion";
import { uploadToStorage } from "@/lib/telegram-upload";
import ScrollReveal from "@/components/ScrollReveal";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import UniversityPicker from "@/components/UniversityPicker";
import { KR_UNIVERSITY, UniversityChoice, universityErrors, isValidPhone } from "@/lib/registration-university";
import { COMMUNITY_ITEMS } from "@/lib/community-links";

interface MemberInfo {
  universityChoice: UniversityChoice;
  universityName: string;
  name: string;
  phone: string;
  roll: string;
  email: string;
  course: string;
  photo: File | null;
  photoPreview: string | null;
}

const UPI_ID = "utsavratan@ybl";
const REGISTRATION_FEE = 500;

const emptyMember = (): MemberInfo => ({
  universityChoice: "",
  universityName: "",
  name: "",
  phone: "",
  roll: "",
  email: "",
  course: "",
  photo: null,
  photoPreview: null,
});

const isValidRoll = (roll: string, universityChoice: UniversityChoice): boolean => {
  const value = roll.trim();

  if (universityChoice === "kr") {
    return /^26\d{8}$/.test(value);
  }

  return universityChoice === "other" && value.length > 0 && value.length <= 100;
};

const CoursePicker = ({
  value,
  onChange,
  options,
  accent = false,
}: {
  value: string;
  onChange: (course: string) => void;
  options: string[];
  accent?: boolean;
}) => {
  if (options.length === 0) {
    return (
      <Input
        placeholder="Course / Branch *"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="md:col-span-2"
      />
    );
  }

  const activeRing = accent
    ? "border-accent bg-accent/15 text-accent shadow-[0_0_18px_-6px_hsl(var(--accent))]"
    : "border-primary bg-primary/15 text-primary shadow-[0_0_18px_-6px_hsl(var(--primary))]";

  return (
    <div className="md:col-span-2">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        Course / Branch <span className="text-destructive">*</span>
      </p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.map((course) => {
          const active = value === course;

          return (
            <button
              key={course}
              type="button"
              onClick={() => onChange(course)}
              aria-pressed={active}
              className={`rounded-xl border px-3 py-3 text-xs font-semibold transition-all ${
                active
                  ? activeRing
                  : "border-border bg-background/40 text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {course}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const Register = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const { open: registrationOpen, closedMessage, isLoading: registrationLoading } = useRegistrationOpen();

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showCommunity, setShowCommunity] = useState(false);
  const [generatedTeamId, setGeneratedTeamId] = useState("");
  const [, setGeneratedPassword] = useState("");
  const [showPayment, setShowPayment] = useState(false);
  const [transactionId, setTransactionId] = useState("");

  const [eligibilityOpen, setEligibilityOpen] = useState(true);
  const [eligibilityConfirmed, setEligibilityConfirmed] = useState(false);
  const [eligibilityDepartment, setEligibilityDepartment] = useState("");
  const [eligibilityLevel, setEligibilityLevel] = useState("");
  const [eligibilityYear, setEligibilityYear] = useState("");
  const [eligibilityStep, setEligibilityStep] = useState(0);
  const [eligibilityAcknowledged, setEligibilityAcknowledged] = useState(false);

  const [showPending, setShowPending] = useState(false);

  const [teamName, setTeamName] = useState("");
  const [leaderName, setLeaderName] = useState("");
  const [leaderPhone, setLeaderPhone] = useState("");
  const [leaderRoll, setLeaderRoll] = useState("");
  const [leaderUniversity, setLeaderUniversity] = useState<UniversityChoice>("");
  const [leaderUniversityName, setLeaderUniversityName] = useState("");
  const [leaderEmail, setLeaderEmail] = useState("");
  const [leaderCourse, setLeaderCourse] = useState("");
  const [leaderPhoto, setLeaderPhoto] = useState<File | null>(null);
  const [leaderPhotoPreview, setLeaderPhotoPreview] = useState<string | null>(null);

  const leaderUniversityDetails = {
    universityChoice: leaderUniversity,
    universityName: leaderUniversityName,
    roll: leaderRoll,
  };

  const [members, setMembers] = useState<MemberInfo[]>([emptyMember(), emptyMember(), emptyMember()]);

  const [teamLogo, setTeamLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const [check1, setCheck1] = useState(false);
  const [check2, setCheck2] = useState(false);
  const [check3, setCheck3] = useState(false);
  const [check4, setCheck4] = useState(false);

  const [courseOptions, setCourseOptions] = useState<string[]>([]);

  useEffect(() => {
    let active = true;

    supabase
      .from("courses" as any)
      .select("name")
      .eq("active", true)
      .order("display_order", { ascending: true })
      .then(({ data }) => {
        if (active) {
          setCourseOptions(
            ((data as unknown as { name: string }[] | null) || []).map((course) => course.name).filter(Boolean),
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setTeamLogo(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleLeaderPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLeaderPhoto(file);
    setLeaderPhotoPreview(URL.createObjectURL(file));
  };

  const updateMember = (idx: number, field: keyof MemberInfo, value: string | File | null) => {
    setMembers((previous) =>
      previous.map((member, index) => {
        if (index !== idx) return member;

        if (field === "photo" && value instanceof File) {
          return {
            ...member,
            photo: value,
            photoPreview: URL.createObjectURL(value),
          };
        }

        return { ...member, [field]: value };
      }),
    );
  };

  const isMemberPartiallyFilled = (member: MemberInfo) =>
    Boolean(
      member.name.trim() ||
      member.phone.trim() ||
      member.roll.trim() ||
      member.email.trim() ||
      member.course.trim() ||
      member.photo ||
      member.universityChoice ||
      member.universityName.trim(),
    );

  const isMemberFullyFilled = (member: MemberInfo) =>
    Boolean(
      member.name.trim() &&
      isValidPhone(member.phone) &&
      isValidRoll(member.roll, member.universityChoice) &&
      member.email.trim() &&
      member.course.trim() &&
      member.photo &&
      universityErrors(member).length === 0,
    );

  const generateTeamId = async (name: string): Promise<string> => {
    const { data, error } = await (supabase as any).rpc("next_team_id", {
      p_team_name: name,
    });

    if (error || !data) {
      throw new Error(error?.message || "Could not generate Team ID");
    }

    return data as string;
  };

  const uploadMemberPhoto = async (file: File, teamId: string): Promise<string> =>
    uploadToStorage(file, `profile-pics/${teamId}`);

  const getPendingItems = (): string[] => {
    const pending: string[] = [];

    if (!eligibilityConfirmed || !eligibilityAcknowledged) {
      pending.push("Eligibility popup confirmation");
    }

    if (!teamName.trim()) pending.push("Team name");
    if (!teamLogo) pending.push("Team logo / team image");
    if (!leaderName.trim()) pending.push("Team leader name");
    if (!leaderPhone.trim()) pending.push("Team leader phone");
    else if (!isValidPhone(leaderPhone)) pending.push("Team leader phone must be 10 digits");

    if (!leaderRoll.trim()) {
      pending.push("Team leader roll number");
    } else if (!isValidRoll(leaderRoll, leaderUniversity)) {
      pending.push("Team leader roll number format");
    }

    if (!leaderEmail.trim()) pending.push("Team leader email");
    if (!leaderCourse.trim()) pending.push("Team leader course / branch");
    if (!leaderPhoto) pending.push("Team leader profile photo");

    pending.push(...universityErrors(leaderUniversityDetails).map((error) => `Team leader: ${error}`));

    members.forEach((member, index) => {
      const memberNumber = index + 2;
      const requiredMember = index === 0;

      if (!requiredMember && !isMemberPartiallyFilled(member)) return;

      if (!member.name.trim()) {
        pending.push(`Member ${memberNumber} name`);
      }

      if (!member.phone.trim()) {
        pending.push(`Member ${memberNumber} phone`);
      } else if (!isValidPhone(member.phone)) {
        pending.push(`Member ${memberNumber} phone must be 10 digits`);
      }

      if (!member.roll.trim()) {
        pending.push(`Member ${memberNumber} roll number`);
      } else if (!isValidRoll(member.roll, member.universityChoice)) {
        pending.push(`Member ${memberNumber} roll number format`);
      }

      if (!member.email.trim()) {
        pending.push(`Member ${memberNumber} email`);
      }

      if (!member.course.trim()) {
        pending.push(`Member ${memberNumber} course / branch`);
      }

      if (!member.photo) {
        pending.push(`Member ${memberNumber} profile photo`);
      }

      pending.push(...universityErrors(member).map((error) => `Member ${memberNumber}: ${error}`));
    });

    if (!check1) pending.push("Declaration 1");
    if (!check2) pending.push("Declaration 2");
    if (!check3) pending.push("Declaration 3");
    if (!check4) pending.push("Declaration 4");

    return [...new Set(pending)];
  };

  const handleProceedToPayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const pending = getPendingItems();

    if (pending.length > 0) {
      setShowPending(true);
      toast({
        title: "Registration incomplete",
        description: `Please complete: ${pending.slice(0, 4).join(", ")}${
          pending.length > 4 ? ` and ${pending.length - 4} more item(s). See the pending list on the form.` : "."
        }`,
        variant: "destructive",
      });
      return;
    }

    const optionalMembers = members.slice(1);

    for (let index = 0; index < optionalMembers.length; index++) {
      const member = optionalMembers[index];

      if (isMemberPartiallyFilled(member) && !isMemberFullyFilled(member)) {
        toast({
          title: "Incomplete optional member",
          description: `Member ${index + 3} has partial details. Complete all fields or leave the member empty.`,
          variant: "destructive",
        });
        return;
      }
    }

    const participants = [
      {
        roll: leaderRoll.trim(),
        universityChoice: leaderUniversity,
      },
      ...members.filter(isMemberFullyFilled).map((member) => ({
        roll: member.roll.trim(),
        universityChoice: member.universityChoice,
      })),
    ];

    const seen = new Set<string>();

    for (const participant of participants) {
      const key = participant.roll.toLowerCase();

      if (seen.has(key)) {
        toast({
          title: "Duplicate roll number",
          description: `Roll number ${participant.roll} is entered more than once.`,
          variant: "destructive",
        });
        return;
      }

      seen.add(key);
    }

    try {
      const rolls = participants.map((participant) => participant.roll);

      const { data: taken, error: rollCheckError } = await (supabase as any).rpc("rolls_taken", { _rolls: rolls });

      if (rollCheckError) {
        throw rollCheckError;
      }

      const registeredRolls = (taken as string[]) || [];

      if (registeredRolls.length > 0) {
        toast({
          title: "Roll number already registered",
          description: `${registeredRolls.join(", ")} already belongs to a registered participant. A student can be part of only one team.`,
          variant: "destructive",
        });
        return;
      }
    } catch (error: any) {
      toast({
        title: "Could not verify roll numbers",
        description: error?.message || "Please try again. We could not check existing registrations.",
        variant: "destructive",
      });
      return;
    }

    setShowPayment(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFinalSubmit = async () => {
    const pending = getPendingItems();

    const invalidOptionalMember = members
      .slice(1)
      .some((member) => isMemberPartiallyFilled(member) && !isMemberFullyFilled(member));

    if (pending.length > 0 || !teamLogo || !leaderPhoto || !isMemberFullyFilled(members[0]) || invalidOptionalMember) {
      toast({
        title: "Missing or invalid registration details",
        description: "Please return to the form and correct all pending items before registering.",
        variant: "destructive",
      });
      setShowPayment(false);
      setShowPending(true);
      return;
    }

    if (!transactionId.trim()) {
      toast({
        title: "Transaction ID required",
        description: "Please enter your UPI Transaction ID.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      let teamId = await generateTeamId(teamName.trim());

      const generatePassword = () => {
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        return Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => chars[n % chars.length]).join("");
      };

      const teamPassword = generatePassword();

      const teamLogoUrl = await uploadToStorage(teamLogo, `team-logos/${teamId}`);

      const leaderPhotoUrl = await uploadMemberPhoto(leaderPhoto, teamId);

      const filledMembers = members.filter(isMemberFullyFilled);

      const memberDetails: any[] = [
        {
          name: leaderName.trim(),
          phone: leaderPhone.trim(),
          roll: leaderRoll.trim(),
          email: leaderEmail.trim(),
          course: leaderCourse.trim(),
          university_choice: leaderUniversity,
          university_name: leaderUniversity === "kr" ? KR_UNIVERSITY : leaderUniversityName.trim(),
          role: "leader",
          photo_url: leaderPhotoUrl,
        },
      ];

      for (const member of filledMembers) {
        if (!member.photo) {
          throw new Error("A participant profile photo is missing.");
        }

        const photoUrl = await uploadMemberPhoto(member.photo, teamId);

        memberDetails.push({
          name: member.name.trim(),
          phone: member.phone.trim(),
          roll: member.roll.trim(),
          email: member.email.trim(),
          course: member.course.trim(),
          university_choice: member.universityChoice,
          university_name: member.universityChoice === "kr" ? KR_UNIVERSITY : member.universityName.trim(),
          photo_url: photoUrl,
        });
      }

      const memberNames = filledMembers.map((member) => member.name.trim());

      const { data: savedTeam, error: teamInsertError } = await supabase.from("teams").insert({
        team_id: teamId,
        team_name: teamName.trim(),
        team_leader: leaderName.trim(),
        leader_email: leaderEmail.trim(),
        leader_phone: leaderPhone.trim(),
        leader_roll: leaderRoll.trim(),
        team_members: memberNames,
        member_details: memberDetails,
        team_logo_url: teamLogoUrl,
        payment_transaction_id: transactionId.trim(),
        passcode: teamPassword,
      } as any).select("team_id").single();

      if (teamInsertError) {
        if ((teamInsertError as any).code === "23505") {
          throw new Error("A roll number or team identifier is already registered. Please verify your details.");
        }

        throw teamInsertError;
      }

      if (!savedTeam?.team_id) throw new Error("Could not confirm the saved Team ID.");
      // The insert allocates the serial atomically; the upload-folder preview
      // is not a reservation and may differ when registrations overlap.
      teamId = savedTeam.team_id;

      const makePasscode = () => Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => n % 10).join("");

      const memberRows = memberDetails.map((member, index) => ({
        team_id: teamId,
        member_index: index + 1,
        member_id: "",
        member_name: member.name,
        member_email: member.email,
        member_roll: member.roll,
        member_photo_url: member.photo_url || null,
        member_passcode: makePasscode(),
      }));

      if (memberRows.length > 0) {
        const { error: memberError } = await supabase.from("member_credentials" as any).insert(memberRows as any);

        if (memberError) {
          if ((memberError as any).code === "23505") {
            throw new Error("One of the roll numbers is already registered with another team.");
          }

          throw memberError;
        }
      }

      try {
        await supabase.functions.invoke("send-email", {
          body: {
            type: "registration_received",
            to_email: leaderEmail.trim(),
            to_name: leaderName.trim(),
            data: {
              team_id: teamId,
              team_name: teamName.trim(),
              team_leader: leaderName.trim(),
              members: memberNames,
              transaction_id: transactionId.trim(),
              amount: REGISTRATION_FEE,
            },
          },
        });
      } catch {
        // Registration is saved even if the confirmation email fails.
      }

      setGeneratedTeamId(teamId);
      setGeneratedPassword(teamPassword);
      setSuccess(true);
      setShowCommunity(true);

      toast({
        title: "Registration received!",
        description: `Team ID ${teamId}. Your payment is under verification — confirmation and receipt will be emailed after approval.`,
      });
    } catch (error: any) {
      toast({
        title: "Registration failed",
        description: error?.message || "Registration failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const ProfilePicUpload = ({
    preview,
    onChange,
    label,
    required = false,
  }: {
    preview: string | null;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    label: string;
    required?: boolean;
  }) => (
    <div className="flex flex-col items-center">
      <label className="group relative cursor-pointer">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-muted-foreground/30 bg-card/80 transition-colors group-hover:border-primary/60">
          {preview ? (
            <img src={preview} alt={`${label} preview`} className="h-full w-full object-cover" />
          ) : (
            <Camera className="h-6 w-6 text-muted-foreground/40" />
          )}
        </div>

        <div className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary shadow-lg shadow-primary/40">
          <Camera className="h-3 w-3 text-primary-foreground" />
        </div>

        <input type="file" accept="image/*" onChange={onChange} required={required && !preview} className="hidden" />
      </label>

      <p className="mt-1 text-[10px] text-muted-foreground/60">{label}</p>
    </div>
  );

  const engineeringDepartment = eligibilityDepartment === "engineering";

  const eligibilityValid =
    Boolean(eligibilityDepartment) &&
    eligibilityLevel === "undergraduate" &&
    Boolean(eligibilityYear) &&
    (engineeringDepartment ? eligibilityYear === "1" : eligibilityYear === "1" || eligibilityYear === "2");

  if (success) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden">
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            mixBlendMode: "screen",
            opacity: 0.9,
            zIndex: 0,
          }}
        >
          <LaserFlow
            color="#4eb8ff"
            wispDensity={3}
            wispIntensity={8}
            wispSpeed={20}
            flowSpeed={0.5}
            verticalSizing={2}
            horizontalSizing={0.8}
            flowStrength={0.8}
            fogIntensity={0.9}
            fogScale={1}
            horizontalBeamOffset={0.2}
            verticalBeamOffset={0}
          />
        </div>

        <div className="gradient-animated absolute inset-0 opacity-20" />

        <motion.div
          className="relative z-10 space-y-6 p-8 text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <CheckCircle className="mx-auto h-20 w-20 text-secondary" />

          <h1 className="glow-text-secondary text-4xl font-bold md:text-5xl">Registration Successful!</h1>

          <div className="glow-border-primary rounded-xl border border-primary/30 bg-card/60 p-6 backdrop-blur-sm">
            <p className="mb-2 text-muted-foreground">Your Team ID</p>
            <p className="glow-text-primary font-mono text-3xl font-bold text-primary">{generatedTeamId}</p>
          </div>

          <p className="mb-4 text-muted-foreground">
            Save your Team ID — you&apos;ll need it for PPT submission, certificates, and more.
          </p>

          <div className="glow-border-secondary rounded-xl border border-secondary/30 bg-card/60 p-5">
            <p className="text-sm font-semibold text-secondary">📧 Check your email</p>
            <p className="mt-2 text-xs text-muted-foreground">
              Your registration confirmation will be sent to{" "}
              <span className="font-mono text-foreground">{leaderEmail}</span>. Your payment is subject to verification.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button onClick={() => setShowCommunity(true)} variant="neon" size="lg">
              <WhatsAppIcon className="mr-2 h-4 w-4" />
              Join the community
            </Button>

            <Button onClick={() => navigate("/")} variant="hero" size="lg">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Button>
          </div>
        </motion.div>

        <Dialog open={showCommunity} onOpenChange={setShowCommunity}>
          <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border-secondary/30 bg-card/95 p-4 backdrop-blur-xl sm:p-6">
            <DialogHeader>
              <DialogTitle className="flex items-start gap-2 pr-6 text-left text-base leading-snug sm:text-xl">
                <WhatsAppIcon className="h-5 w-5" />
                Join the AARAMBHATHON community
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Official updates, problem statement releases, and schedule changes are shared in the community.
              </p>

              <ol className="space-y-3 text-sm">
                {[
                  "Open the community links and join with your registered phone number.",
                  "Team leaders should join the Team Leaders Room.",
                  "Use the Doubt Room for questions about submissions, payments, and logistics.",
                  "Add all teammates to the relevant community groups.",
                  `Set your display name as: Your Name - ${generatedTeamId}`,
                ].map((step, index) => (
                  <li key={step} className="flex gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary">
                      {index + 1}
                    </span>
                    <span className="min-w-0 break-words text-foreground/85">{step}</span>
                  </li>
                ))}
              </ol>

              <div className="space-y-2">
                {COMMUNITY_ITEMS.map((item) => (
                  <Button
                    key={item.key}
                    className="h-auto min-h-10 w-full justify-between whitespace-normal py-2 text-left"
                    variant={item.key === "community" ? "hero" : "neon"}
                    onClick={() => window.open(item.href, "_blank", "noopener,noreferrer")}
                  >
                    <span className="flex items-center">
                      <WhatsAppIcon className="mr-2 h-4 w-4" />
                      Join {item.label}
                    </span>
                    <span className="hidden text-[11px] opacity-70 sm:inline">{item.hint}</span>
                  </Button>
                ))}

                <Button variant="ghost" className="w-full" onClick={() => setShowCommunity(false)}>
                  I&apos;ll do it later
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (showPayment) {
    const upiLink = `upi://pay?pa=${UPI_ID}&pn=Aarambhathon&am=${REGISTRATION_FEE}&cu=INR&tn=Aarambhathon+Registration`;
    const filledMembers = members.filter(isMemberFullyFilled);

    return (
      <div className="relative min-h-screen overflow-hidden px-2 py-8 sm:px-4 sm:py-12">
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            mixBlendMode: "screen",
            opacity: 0.9,
            zIndex: 0,
          }}
        >
          <LaserFlow
            color="#4eb8ff"
            wispDensity={3}
            wispIntensity={8}
            wispSpeed={20}
            flowSpeed={0.5}
            verticalSizing={2}
            horizontalSizing={0.8}
            flowStrength={0.8}
            fogIntensity={0.9}
            fogScale={1}
            horizontalBeamOffset={0.2}
            verticalBeamOffset={0}
          />
        </div>

        <div className="gradient-animated absolute inset-0 opacity-20" />

        <div className="container relative z-10 mx-auto max-w-2xl px-2 sm:px-4">
          <Button onClick={() => setShowPayment(false)} variant="ghost" className="mb-4 sm:mb-6">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Form
          </Button>

          <ScrollReveal direction="up" delay={0}>
            <Card className="glow-border-secondary mb-4 border-secondary/30 bg-card/50 p-4 backdrop-blur-sm sm:mb-6 sm:p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-secondary sm:text-xl">
                <Users className="h-5 w-5" />
                Team Summary
              </h2>

              <p className="mb-4 text-xs text-muted-foreground">Review your details before proceeding with payment.</p>

              <div className="mb-3 rounded-lg border border-primary/20 bg-card/80 p-3 sm:p-4">
                <div className="flex items-center gap-3">
                  {logoPreview && (
                    <img
                      src={logoPreview}
                      alt="Team logo"
                      className="h-12 w-12 rounded-full border border-primary/30 object-cover"
                    />
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Team Name</p>
                    <p className="text-sm font-bold text-primary sm:text-base">{teamName}</p>
                  </div>
                </div>
              </div>

              <div className="mb-3 rounded-lg border border-accent/20 bg-card/80 p-3 sm:p-4">
                <p className="mb-2 text-xs font-semibold text-accent">👑 Team Leader</p>
                <div className="flex items-center gap-3">
                  {leaderPhotoPreview && (
                    <img
                      src={leaderPhotoPreview}
                      alt="Team leader"
                      className="h-10 w-10 rounded-full border border-accent/30 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{leaderName}</p>
                    <p className="truncate text-xs text-muted-foreground">{leaderEmail}</p>
                    <p className="text-xs text-muted-foreground">
                      {leaderPhone} • {leaderRoll} • {leaderCourse}
                    </p>
                  </div>
                </div>
              </div>

              {filledMembers.map((member, index) => (
                <div
                  key={`${member.roll}-${index}`}
                  className="mb-3 rounded-lg border border-primary/20 bg-card/80 p-3 sm:p-4"
                >
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Member {index + 2}</p>

                  <div className="flex items-center gap-3">
                    {member.photoPreview && (
                      <img
                        src={member.photoPreview}
                        alt={`Member ${index + 2}`}
                        className="h-10 w-10 rounded-full border border-primary/30 object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{member.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.phone} • {member.roll} • {member.course}
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              <Button onClick={() => setShowPayment(false)} variant="outline" size="sm" className="mt-2 w-full">
                ✏️ Edit Details
              </Button>
            </Card>
          </ScrollReveal>

          <ScrollReveal direction="up" delay={0.15}>
            <Card className="glow-border-primary border-primary/30 bg-card/60 p-4 text-center backdrop-blur-sm sm:p-6">
              <CreditCard className="mx-auto mb-3 h-12 w-12 text-primary sm:h-16 sm:w-16" />

              <h2 className="glow-text-primary mb-2 text-2xl font-bold sm:text-3xl">Payment</h2>

              <p className="mb-4 text-sm text-muted-foreground">
                Pay ₹{REGISTRATION_FEE} to complete your registration.
              </p>

              <div className="mb-4 rounded-xl border border-accent/30 bg-card/80 p-4 sm:p-6">
                <p className="mb-1 text-sm text-muted-foreground">Registration Fee</p>
                <p className="glow-text-accent text-3xl font-bold text-accent sm:text-4xl">₹{REGISTRATION_FEE}</p>
              </div>

              <a
                href={upiLink}
                className="mb-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-secondary py-3 text-base font-semibold text-secondary-foreground shadow-lg shadow-secondary/30 transition-all duration-300 hover:bg-secondary/90 sm:py-4 sm:text-lg"
              >
                📱 Pay ₹{REGISTRATION_FEE} via UPI App
              </a>

              <p className="mb-4 text-xs text-muted-foreground">
                Open your UPI app to complete the payment with prefilled details.
              </p>

              <div className="relative mb-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-muted-foreground/20" />
                <span className="text-xs text-muted-foreground">OR scan QR code</span>
                <div className="h-px flex-1 bg-muted-foreground/20" />
              </div>

              <div className="mb-4 rounded-xl border border-primary/20 bg-card/80 p-4 sm:p-6">
                <div className="mb-2 inline-block rounded-xl bg-white p-3 sm:p-4">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiLink)}`}
                    alt="UPI payment QR code"
                    className="mx-auto h-40 w-40 sm:h-48 sm:w-48"
                  />
                </div>
                <p className="mt-2 font-mono text-sm text-primary">{UPI_ID}</p>
              </div>

              <div className="mb-4 text-left">
                <label className="mb-1.5 block text-sm font-medium text-muted-foreground">
                  UPI Transaction ID <span className="text-destructive">*</span>
                </label>
                <Input
                  placeholder="Enter your UPI Transaction ID"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  className="text-center font-mono"
                  required
                />
                <p className="mt-1 text-xs text-muted-foreground">Find this in your UPI app payment history.</p>
              </div>

              <Button
                onClick={handleFinalSubmit}
                disabled={loading}
                variant="hero"
                size="lg"
                className="w-full py-5 text-base sm:py-6 sm:text-lg"
              >
                {loading ? "Registering..." : "Confirm Payment & Register"}
              </Button>
            </Card>
          </ScrollReveal>
        </div>
      </div>
    );
  }

  if (!registrationOpen && !registrationLoading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
        <div className="gradient-animated absolute inset-0 opacity-20" />
        <div className="glow-frame relative z-10 w-full max-w-md rounded-3xl">
          <div className="space-y-4 rounded-3xl bg-card/70 p-8 text-center backdrop-blur-xl">
            <Lock className="mx-auto h-10 w-10 text-primary" />
            <h1 className="glow-text-primary text-2xl font-bold">Registration Closed</h1>
            <p className="text-sm text-muted-foreground">{closedMessage}</p>
            <Button onClick={() => navigate("/")} variant="hero" className="w-full">
              Back to Home
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <Dialog
        open={eligibilityOpen && !eligibilityConfirmed}
        onOpenChange={() => {
          if (!eligibilityConfirmed) setEligibilityOpen(true);
        }}
      >
        <DialogContent
          className="box-border max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] min-w-0 max-w-xl overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl border-primary/40 bg-background p-3 shadow-2xl sm:max-h-[92dvh] sm:p-7 [&>button]:hidden"
          aria-describedby="eligibility-description"
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader className="min-w-0 space-y-2">
            <DialogTitle className="break-words text-center text-lg font-bold leading-tight sm:text-2xl">
              AARAMBHATHON 2.0
              <span className="mt-1 block text-base sm:text-xl">Eligibility Confirmation</span>
            </DialogTitle>
          </DialogHeader>

          <div className="w-full min-w-0 space-y-4 text-sm">
            <p id="eligibility-description" className="break-words text-muted-foreground">
              Answer three quick questions to check your eligibility. Your registration form will unlock only if you
              meet the criteria.
            </p>

            <div className="grid w-full min-w-0 grid-cols-3 gap-1.5 sm:gap-2" aria-label="Eligibility steps">
              {["Programme", "Department", "Study year"].map((label, index) => (
                <div
                  key={label}
                  className={`min-w-0 rounded-xl border p-1.5 text-center sm:p-2 ${
                    eligibilityStep === index
                      ? "border-primary bg-primary/10"
                      : eligibilityStep > index
                        ? "border-primary/40 bg-primary/5"
                        : "border-border bg-card"
                  }`}
                >
                  <span
                    className={`mx-auto mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      eligibilityStep >= index ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="block break-words text-[10px] font-semibold leading-tight sm:text-xs">{label}</span>
                </div>
              ))}
            </div>

            <div className="box-border min-h-[180px] w-full min-w-0 max-w-full rounded-2xl border border-border bg-card/50 p-3 sm:min-h-[235px] sm:p-5">
              {eligibilityStep === 0 && (
                <fieldset className="w-full min-w-0">
                  <legend className="mb-1 break-words text-base font-bold sm:text-lg">
                    Are you a UG or PG student?
                  </legend>
                  <p className="mb-4 text-xs text-muted-foreground">Postgraduate (PG) students are not eligible.</p>

                  <div className="grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      {
                        value: "undergraduate",
                        title: "Undergraduate (UG)",
                        detail: "Bachelor's degree programme",
                      },
                      {
                        value: "postgraduate",
                        title: "Postgraduate (PG)",
                        detail: "Not eligible for this event",
                      },
                    ].map((option) => {
                      const active = eligibilityLevel === option.value;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setEligibilityLevel(option.value);
                            setEligibilityYear("");
                          }}
                          className={`flex min-h-[84px] w-full min-w-0 flex-col items-start justify-center rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[92px] sm:p-4 ${
                            active
                              ? "border-primary bg-primary/10 ring-1 ring-primary"
                              : "border-border bg-background hover:border-primary/50"
                          }`}
                        >
                          <span className="break-words font-semibold">{option.title}</span>
                          <span className="mt-1 break-words text-xs text-muted-foreground">{option.detail}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {eligibilityStep === 1 && (
                <fieldset className="w-full min-w-0">
                  <legend className="mb-1 break-words text-base font-bold sm:text-lg">
                    Which department are you from?
                  </legend>
                  <p className="mb-4 text-xs text-muted-foreground">
                    Choose the department you are currently studying in.
                  </p>

                  <div className="grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      {
                        value: "engineering",
                        title: "Engineering",
                        detail: "1st-year UG students only",
                      },
                      {
                        value: "other",
                        title: "Other department",
                        detail: "1st- or 2nd-year UG students",
                      },
                    ].map((option) => {
                      const active = eligibilityDepartment === option.value;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setEligibilityDepartment(option.value);
                            setEligibilityYear("");
                          }}
                          className={`flex min-h-[84px] w-full min-w-0 flex-col items-start justify-center rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[92px] sm:p-4 ${
                            active
                              ? "border-primary bg-primary/10 ring-1 ring-primary"
                              : "border-border bg-background hover:border-primary/50"
                          }`}
                        >
                          <span className="break-words font-semibold">{option.title}</span>
                          <span className="mt-1 break-words text-xs text-muted-foreground">{option.detail}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {eligibilityStep === 2 && (
                <fieldset className="w-full min-w-0 max-w-full">
                  <legend className="mb-2 break-words text-base font-bold sm:text-lg">
                    Which year are you studying in?
                  </legend>
                  <p className="mb-4 break-words text-sm text-muted-foreground">
                    {engineeringDepartment
                      ? "Engineering students must be in 1st year."
                      : "Other departments may select 1st or 2nd year."}
                  </p>

                  <div className="grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      { value: "1", title: "1st Year" },
                      ...(!engineeringDepartment && eligibilityDepartment ? [{ value: "2", title: "2nd Year" }] : []),
                    ].map((option) => {
                      const active = eligibilityYear === option.value;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setEligibilityYear(option.value)}
                          className={`flex min-h-[72px] w-full min-w-0 items-center justify-center rounded-xl border px-3 py-4 text-center text-base font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                            active
                              ? "border-primary bg-primary/10 ring-1 ring-primary"
                              : "border-border bg-background hover:border-primary/50"
                          }`}
                        >
                          <span className="break-words">{option.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </div>

            {eligibilityLevel === "postgraduate" && (
              <p
                role="alert"
                className="break-words rounded-lg border border-destructive/30 bg-destructive/5 p-3 font-medium text-destructive"
              >
                PG students are not eligible for AARAMBHATHON 2.0.
              </p>
            )}

            {eligibilityStep === 2 &&
              eligibilityLevel === "undergraduate" &&
              eligibilityDepartment &&
              eligibilityYear &&
              !eligibilityValid && (
                <p
                  role="alert"
                  className="break-words rounded-lg border border-destructive/30 bg-destructive/5 p-3 font-medium text-destructive"
                >
                  Based on these selections, you do not meet the eligibility criteria.
                </p>
              )}

            {eligibilityStep === 2 && eligibilityValid && (
              <label className="flex min-w-0 items-start gap-3 rounded-xl border border-border p-3">
                <Checkbox
                  checked={eligibilityAcknowledged}
                  onCheckedChange={(value) => setEligibilityAcknowledged(Boolean(value))}
                />
                <span className="min-w-0 break-words text-sm leading-relaxed">
                  I confirm that my selected programme, department and year are accurate. I understand that
                  discrepancies may lead to elimination at any stage without a refund.
                </span>
              </label>
            )}

            <div className="flex w-full min-w-0 flex-col-reverse gap-2 pt-1 sm:flex-row">
              {eligibilityStep > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full min-w-0 sm:flex-1"
                  onClick={() => setEligibilityStep((step) => Math.max(0, step - 1))}
                >
                  Back
                </Button>
              )}

              {eligibilityStep < 2 ? (
                <Button
                  type="button"
                  variant="hero"
                  className="min-h-11 w-full min-w-0 whitespace-normal px-3 sm:flex-1"
                  disabled={eligibilityStep === 0 ? !eligibilityLevel : !eligibilityDepartment}
                  onClick={() => setEligibilityStep((step) => Math.min(2, step + 1))}
                >
                  Next step <span aria-hidden="true">→</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="hero"
                  className="min-h-11 w-full min-w-0 whitespace-normal px-3 sm:flex-1"
                  disabled={!eligibilityValid || !eligibilityAcknowledged}
                  onClick={() => {
                    setEligibilityConfirmed(true);
                    setEligibilityOpen(false);
                  }}
                >
                  Confirm eligibility &amp; continue
                </Button>
              )}
            </div>

            <p className="break-words text-center text-xs text-muted-foreground">
              Step {eligibilityStep + 1} of 3 · Complete the eligibility check to register.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {!eligibilityConfirmed ? (
        <div className="min-h-screen" aria-hidden="true" />
      ) : (
        <div className="relative min-h-screen overflow-hidden px-2 py-8 sm:px-4 sm:py-12">
          <div
            className="pointer-events-none fixed inset-0"
            style={{
              mixBlendMode: "screen",
              opacity: 0.9,
              zIndex: 0,
            }}
          >
            <LaserFlow
              color="#4eb8ff"
              wispDensity={3}
              wispIntensity={8}
              wispSpeed={20}
              flowSpeed={0.5}
              verticalSizing={2}
              horizontalSizing={0.8}
              flowStrength={0.8}
              fogIntensity={0.9}
              fogScale={1}
              horizontalBeamOffset={0.2}
              verticalBeamOffset={0}
            />
          </div>

          <div className="gradient-animated absolute inset-0 opacity-20" />

          <div className="container relative z-10 mx-auto max-w-3xl px-2 sm:px-4">
            <Button onClick={() => navigate("/")} variant="ghost" className="mb-4 sm:mb-6">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h1 className="glow-text-primary mb-2 text-center text-2xl font-bold sm:text-4xl md:text-5xl">
                Register Your Team
              </h1>

              <p className="mb-2 text-center text-sm text-muted-foreground sm:text-base">
                Fill in your team details to register for AARAMBHATHON <span className="text-accent">2.0</span>
              </p>

              <p className="mb-6 text-center text-sm font-semibold text-accent sm:mb-8 sm:text-base">
                Registration Fee: ₹{REGISTRATION_FEE} per team
              </p>

              <form noValidate onSubmit={handleProceedToPayment}>
                <ScrollReveal direction="up" delay={0}>
                  <Card className="glow-border-primary mb-4 border-primary/30 bg-card/50 p-4 backdrop-blur-sm sm:mb-6 sm:p-6">
                    <h2 className="mb-4 flex items-center gap-2 text-lg font-bold sm:text-xl">
                      <Users className="h-5 w-5 text-primary" />
                      Team Information
                    </h2>

                    <Input
                      placeholder="Team Name *"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      required
                      className="mb-6"
                    />

                    <div className="mb-2 flex flex-col items-center">
                      <p className="mb-3 text-sm font-medium text-muted-foreground">
                        Team Logo / Team Image <span className="text-destructive">*</span>
                      </p>

                      <label className="group relative cursor-pointer">
                        <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-muted-foreground/40 bg-card/80 transition-colors group-hover:border-primary/60">
                          {logoPreview ? (
                            <img src={logoPreview} alt="Team logo preview" className="h-full w-full object-cover" />
                          ) : (
                            <Camera className="h-10 w-10 text-muted-foreground/40" />
                          )}
                        </div>

                        <div className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary shadow-lg shadow-primary/40">
                          <Camera className="h-4 w-4 text-primary-foreground" />
                        </div>

                        <input type="file" accept="image/*" onChange={handleLogoChange} className="hidden" />
                      </label>
                    </div>
                  </Card>
                </ScrollReveal>

                <ScrollReveal direction="up" delay={0.1}>
                  <Card className="glow-border-primary mb-4 border-primary/30 bg-card/50 p-4 backdrop-blur-sm sm:mb-6 sm:p-6">
                    <h2 className="mb-4 text-lg font-bold text-accent sm:text-xl">
                      👑 Team Leader <span className="text-destructive">*</span>
                    </h2>

                    <div className="mb-4 flex justify-center">
                      <ProfilePicUpload
                        preview={leaderPhotoPreview}
                        onChange={handleLeaderPhotoChange}
                        label="Profile Photo *"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <UniversityPicker
                        label="Team leader"
                        choice={leaderUniversity}
                        name={leaderUniversityName}
                        onChoice={(value) => {
                          setLeaderUniversity(value);
                          if (value === "kr") {
                            setLeaderUniversityName("");
                          }
                        }}
                        onName={setLeaderUniversityName}
                      />

                      <Input
                        placeholder="Full Name *"
                        value={leaderName}
                        onChange={(e) => setLeaderName(e.target.value)}
                        required
                      />

                      <Input
                        placeholder="Phone Number *"
                        value={leaderPhone}
                        onChange={(e) => setLeaderPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                        inputMode="numeric"
                        maxLength={10}
                        required
                        type="tel"
                      />

                      <Input
                        placeholder={leaderUniversity === "kr" ? "Roll Number (26 + 8 digits) *" : "Roll Number *"}
                        aria-label="Team leader roll number"
                        maxLength={leaderUniversity === "kr" ? 10 : 100}
                        inputMode={leaderUniversity === "kr" ? "numeric" : "text"}
                        value={leaderRoll}
                        onChange={(e) =>
                          setLeaderRoll(
                            leaderUniversity === "kr"
                              ? e.target.value.replace(/\D/g, "").slice(0, 10)
                              : e.target.value.slice(0, 100),
                          )
                        }
                        aria-invalid={leaderRoll.trim().length > 0 && !isValidRoll(leaderRoll, leaderUniversity)}
                        required
                      />

                      <Input
                        placeholder="Email *"
                        value={leaderEmail}
                        onChange={(e) => setLeaderEmail(e.target.value)}
                        required
                        type="email"
                      />

                      <CoursePicker value={leaderCourse} onChange={setLeaderCourse} options={courseOptions} accent />
                    </div>
                  </Card>
                </ScrollReveal>

                {members.map((member, idx) => {
                  const memberNumber = idx + 2;
                  const isRequired = idx === 0;
                  const isOptionalButPartial = idx > 0 && isMemberPartiallyFilled(member);

                  return (
                    <ScrollReveal key={memberNumber} direction="up" delay={0.1 + idx * 0.1}>
                      <Card className="glow-border-primary mb-4 border-primary/30 bg-card/50 p-4 backdrop-blur-sm sm:mb-6 sm:p-6">
                        <div className="mb-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <h2 className="text-base font-bold sm:text-xl">
                            Member {memberNumber}
                            {isRequired && <span className="ml-1 text-destructive">*</span>}
                          </h2>

                          {!isRequired && <p className="text-xs text-muted-foreground">Optional</p>}
                        </div>

                        <div className="mb-4 flex justify-center">
                          <ProfilePicUpload
                            preview={member.photoPreview}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                updateMember(idx, "photo", file);
                              }
                            }}
                            label="Profile Photo"
                            required={isRequired || isOptionalButPartial}
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <UniversityPicker
                            label={`Member ${memberNumber}`}
                            choice={member.universityChoice}
                            name={member.universityName}
                            onChoice={(value) => {
                              updateMember(idx, "universityChoice", value);

                              if (value === "kr") {
                                updateMember(idx, "universityName", "");
                              }
                            }}
                            onName={(value) => updateMember(idx, "universityName", value)}
                          />

                          <Input
                            placeholder={isRequired ? "Full Name *" : "Full Name"}
                            value={member.name}
                            onChange={(e) => updateMember(idx, "name", e.target.value)}
                            required={isRequired || isOptionalButPartial}
                          />

                          <Input
                            placeholder={isRequired ? "Phone Number *" : "Phone Number"}
                            value={member.phone}
                            onChange={(e) => updateMember(idx, "phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
                            inputMode="numeric"
                            maxLength={10}
                            required={isRequired || isOptionalButPartial}
                            type="tel"
                          />

                          <Input
                            placeholder={
                              member.universityChoice === "kr" ? "Roll Number (26 + 8 digits)" : "Roll Number"
                            }
                            aria-label={`Member ${memberNumber} roll number`}
                            maxLength={member.universityChoice === "kr" ? 10 : 100}
                            inputMode={member.universityChoice === "kr" ? "numeric" : "text"}
                            value={member.roll}
                            onChange={(e) =>
                              updateMember(
                                idx,
                                "roll",
                                member.universityChoice === "kr"
                                  ? e.target.value.replace(/\D/g, "").slice(0, 10)
                                  : e.target.value.slice(0, 100),
                              )
                            }
                            aria-invalid={
                              member.roll.trim().length > 0 && !isValidRoll(member.roll, member.universityChoice)
                            }
                            required={isRequired || isOptionalButPartial}
                          />

                          <Input
                            placeholder={isRequired ? "Email *" : "Email"}
                            value={member.email}
                            onChange={(e) => updateMember(idx, "email", e.target.value)}
                            required={isRequired || isOptionalButPartial}
                            type="email"
                          />

                          <CoursePicker
                            value={member.course}
                            onChange={(course) => updateMember(idx, "course", course)}
                            options={courseOptions}
                          />
                        </div>
                      </Card>
                    </ScrollReveal>
                  );
                })}

                <ScrollReveal direction="up" delay={0.4}>
                  <Card className="glow-border-accent mb-4 border-accent/30 bg-card/50 p-4 backdrop-blur-sm sm:mb-6 sm:p-6">
                    <h2 className="mb-4 text-lg font-bold text-accent sm:text-xl">Declarations</h2>

                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <Checkbox id="check1" checked={check1} onCheckedChange={(value) => setCheck1(Boolean(value))} />
                        <label htmlFor="check1" className="cursor-pointer text-sm text-muted-foreground">
                          I confirm that all the details provided above are correct and accurate.
                        </label>
                      </div>

                      <div className="flex items-start gap-3">
                        <Checkbox id="check2" checked={check2} onCheckedChange={(value) => setCheck2(Boolean(value))} />
                        <label htmlFor="check2" className="cursor-pointer text-sm text-muted-foreground">
                          I agree to abide by all rules and regulations set by the organisers of Aarambhathon.
                        </label>
                      </div>

                      <div className="flex items-start gap-3">
                        <Checkbox id="check3" checked={check3} onCheckedChange={(value) => setCheck3(Boolean(value))} />
                        <label htmlFor="check3" className="cursor-pointer text-sm text-muted-foreground">
                          I understand that any violation of rules may lead to disqualification without prior notice.
                        </label>
                      </div>

                      <div className="flex items-start gap-3">
                        <Checkbox id="check4" checked={check4} onCheckedChange={(value) => setCheck4(Boolean(value))} />
                        <label htmlFor="check4" className="cursor-pointer text-sm text-muted-foreground">
                          I confirm that all participants meet the eligibility criteria and agree to follow the rules
                          and instructions. I understand that any discrepancy or false information may lead to
                          elimination at any stage, without any refund of the registration fee.
                        </label>
                      </div>
                    </div>
                  </Card>
                </ScrollReveal>

                {showPending && (
                  <Card className="mb-4 border-destructive/40 bg-destructive/5 p-4">
                    <h3 className="mb-2 font-semibold text-destructive">
                      Pending items — please complete before proceeding
                    </h3>

                    {getPendingItems().length > 0 ? (
                      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                        {getPendingItems().map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">No pending items found.</p>
                    )}
                  </Card>
                )}

                <Button type="submit" variant="hero" size="lg" className="w-full py-6 text-lg">
                  <CreditCard className="mr-2 h-5 w-5" />
                  Proceed to Payment — ₹{REGISTRATION_FEE}
                </Button>
              </form>
            </motion.div>
          </div>
        </div>
      )}
    </>
  );
};

export default Register;
