import OtpLogin from "@/components/OtpLogin";

export default function BroadcastLogin() {
  return (
    <OtpLogin
      title="Aarambhathon Broadcast Control"
      redirectTo="/directors-coordinator-manager"
      portal="broadcast"
    />
  );
}
