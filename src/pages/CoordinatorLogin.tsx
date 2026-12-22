import OtpLogin from "@/components/OtpLogin";

const CoordinatorLogin = () => {
  return (
    <OtpLogin
      title="Coordinator Portal"
      redirectTo="/coordinator-dashboard"
      portal="coordinator"
    />
  );
};

export default CoordinatorLogin;
