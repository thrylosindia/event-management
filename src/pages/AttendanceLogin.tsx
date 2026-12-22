import OtpLogin from "@/components/OtpLogin";

const AttendanceLogin = () => {
  return (
    <OtpLogin
      title="Attendance Portal"
      redirectTo="/attendance-dashboard"
      portal="attendance"
    />
  );
};

export default AttendanceLogin;
