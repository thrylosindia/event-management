import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const TermsAndConditions = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen py-12 px-4 bg-background">
      <div className="container mx-auto max-w-3xl">
        <Button onClick={() => navigate(-1)} variant="ghost" className="mb-6">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>

        <h1 className="text-4xl font-bold mb-8 glow-text-primary">Terms & Conditions</h1>

        <div className="prose prose-invert max-w-none space-y-6 text-muted-foreground">
          <p className="text-sm">Last updated: March 2026</p>

          <h2 className="text-xl font-bold text-foreground">1. Introduction</h2>
          <p>
            Welcome to Aarambhathon, organized by K.R. Mangalam University. By registering for and participating in this
            hackathon, you agree to be bound by these Terms & Conditions.
          </p>

          <h2 className="text-xl font-bold text-foreground">2. Eligibility</h2>
          <p>
            Aarambhathon is open to all first-year students of K.R. Mangalam University. Participants must register with
            valid university credentials. Teams must consist of 2 to 4 members.
          </p>

          <h2 className="text-xl font-bold text-foreground">3. Registration & Payment</h2>
          <p>
            A non-refundable registration fee of ₹500 per team is required. Payment must be made via UPI at the time of
            registration. A valid UPI transaction ID is required for verification. Registration is confirmed only upon
            successful payment verification.
          </p>

          <h2 className="text-xl font-bold text-foreground">4. Event Rules</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>All work must be original and created during the hackathon period.</li>
            <li>Use of pre-built solutions or plagiarized code is strictly prohibited.</li>
            <li>Teams must present their projects for evaluation within the given timeframe.</li>
            <li>Decisions made by the judges are final and binding.</li>
            <li>Participants must maintain appropriate conduct throughout the event.</li>
          </ul>

          <h2 className="text-xl font-bold text-foreground">5. Intellectual Property</h2>
          <p>
            Participants retain full ownership of their projects. However, by participating, you grant Aarambhathon
            organizers the right to use project names, descriptions, and images for promotional purposes.
          </p>

          <h2 className="text-xl font-bold text-foreground">6. Liability</h2>
          <p>
            The organizers are not responsible for any loss or damage to personal belongings. Participants are
            responsible for their own equipment and safety. The organizers reserve the right to disqualify any team for
            violation of rules.
          </p>

          <h2 className="text-xl font-bold text-foreground">7. Privacy</h2>
          <p>
            Personal information collected during registration will be used solely for event management and
            communication purposes. We do not share your data with third parties.
          </p>

          <h2 className="text-xl font-bold text-foreground">8. Changes</h2>
          <p>
            The organizers reserve the right to modify these terms at any time. Participants will be notified of any
            significant changes.
          </p>

          <h2 className="text-xl font-bold text-foreground">9. Contact</h2>
          <p>
            For questions about these terms, email us at{" "}
            <a href="mailto:aarambhathon@gmail.com" className="text-primary hover:underline">
              aarambhathon@gmail.com
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
};

export default TermsAndConditions;
