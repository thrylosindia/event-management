import OtpLogin from "@/components/OtpLogin";

const RefresheeLogin = () => {
  return (
    <OtpLogin
      title="Refreshee Portal"
      redirectTo="/refreshee-dashboard"
      showAdminManager={true}
    />
  );
};

export default RefresheeLogin;
