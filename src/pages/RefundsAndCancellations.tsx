import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const RefundsAndCancellations = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen py-12 px-4 bg-background">
      <div className="container mx-auto max-w-3xl">
        <Button onClick={() => navigate(-1)} variant="ghost" className="mb-6">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>

        <h1 className="text-4xl font-bold mb-8 glow-text-primary">Refunds & Cancellations</h1>

        <div className="prose prose-invert max-w-none space-y-6 text-muted-foreground">
          <p className="text-sm">Last updated: October 2026</p>

          <h2 className="text-xl font-bold text-foreground">1. Registration Fee</h2>
          <p>The registration fee for Aarambhathon is ₹500 per team, payable via UPI at the time of registration.</p>

          <h2 className="text-xl font-bold text-foreground">2. Refund Policy</h2>
          <p>
            The registration fee is <strong>non-refundable</strong> under normal circumstances. However, refunds may be
            considered in the following cases:
          </p>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              <strong>Event Cancellation:</strong> If the event is cancelled by the organizers, a full refund will be
              processed within 3-4 business days.
            </li>
            <li>
              <strong>Duplicate Payment:</strong> If a duplicate payment is detected, the extra amount will be refunded
              within 3-4 business days.
            </li>
            <li>
              <strong>Technical Payment Failure:</strong> If payment was deducted but registration was not confirmed due
              to a technical error, a refund or re-registration will be facilitated.
            </li>
          </ul>

          <h2 className="text-xl font-bold text-foreground">3. Cancellation Policy</h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>Teams may withdraw from the event at any time, but no refund will be provided.</li>
            <li>
              The organizers reserve the right to cancel or postpone the event due to unforeseen circumstances. In such
              cases, registered teams will be notified promptly.
            </li>
          </ul>

          <h2 className="text-xl font-bold text-foreground">4. How to Request a Refund</h2>
          <p>
            To request a refund (for eligible cases), please email{" "}
            <a href="mailto:aarambhathon@gmail.com" className="text-primary hover:underline">
              aarambhathon@gmail.com
            </a>{" "}
            with the following details:
          </p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Team Name and Team ID</li>
            <li>UPI Transaction ID</li>
            <li>Reason for refund request</li>
          </ul>

          <h2 className="text-xl font-bold text-foreground">5. Refund Processing</h2>
          <p>
            Approved refunds will be credited back to the original payment method (UPI) within 7-10 business days. You
            will receive a confirmation email once the refund is processed.
          </p>

          <h2 className="text-xl font-bold text-foreground">6. Contact</h2>
          <p>
            For any refund or cancellation queries, reach out at{" "}
            <a href="mailto:aarambhathon@gmail.com" className="text-primary hover:underline">
              aarambhathon@gmail.com
            </a>{" "}
            or call{" "}
            <a href="tel:9871831555" className="text-primary hover:underline">
              9871831555
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
};

export default RefundsAndCancellations;
