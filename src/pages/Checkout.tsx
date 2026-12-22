import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { QRCodeSVG } from "qrcode.react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Download, CheckCircle2 } from "lucide-react";
import LaserFlow from "@/components/LaserFlow";
import { toast } from "sonner";

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

interface OrderData {
  user_name: string;
  phone_number: string;
  team_id: string;
  transaction_id: string;
  items: CartItem[];
  total_amount: number;
  created_at: string;
}

const ReceiptView = ({ order, onBack }: { order: OrderData; onBack: () => void }) => {
  const receiptRef = useRef<HTMLDivElement>(null);

  const downloadReceipt = async () => {
    if (!receiptRef.current) return;
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(receiptRef.current, { quality: 1, pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = `aarambhathon-receipt-${order.team_id}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Receipt downloaded!");
    } catch {
      toast.error("Failed to download receipt");
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 15 }}
        className="text-center"
      >
        <CheckCircle2 className="h-16 w-16 text-secondary mx-auto mb-3 glow-text-secondary" />
        <h2 className="text-3xl font-bold glow-text-secondary">Order Placed!</h2>
        <p className="text-muted-foreground mt-2">Your order has been received. Our team will verify your payment.</p>
      </motion.div>

      {/* Receipt card */}
      <div
        ref={receiptRef}
        className="w-full max-w-sm rounded-2xl overflow-hidden"
        style={{ background: "linear-gradient(135deg, #0a0a14 0%, #0d1a2e 50%, #080d1a 100%)", fontFamily: "Orbitron, monospace" }}
      >
        {/* Header */}
        <div style={{ background: "linear-gradient(90deg, #00b4ff, #8b00ff)", padding: "20px 24px 16px" }}>
          <div style={{ color: "#fff", fontSize: "20px", fontWeight: 900, letterSpacing: "2px" }}>
            AARAMBHATHON 2.0
          </div>
          <div style={{ color: "rgba(255,255,255,0.8)", fontSize: "11px", marginTop: "4px" }}>
            K.R. Mangalam University
          </div>
          <div style={{ color: "rgba(255,255,255,0.9)", fontSize: "13px", fontWeight: 700, marginTop: "8px" }}>
            🧾 REFRESHMENT RECEIPT
          </div>
        </div>

        {/* Dashed divider */}
        <div style={{ borderTop: "2px dashed #1e3a5f", margin: "0 20px" }} />

        {/* Details */}
        <div style={{ padding: "16px 24px", color: "#e0eaff" }}>
          <div style={{ marginBottom: "12px" }}>
            <div style={{ color: "#4eb8ff", fontSize: "10px", fontWeight: 700, letterSpacing: "1px", marginBottom: "4px" }}>CUSTOMER</div>
            <div style={{ fontSize: "14px", fontWeight: 700 }}>{order.user_name}</div>
            <div style={{ fontSize: "12px", color: "#8ab4cc" }}>{order.phone_number}</div>
          </div>
          <div style={{ marginBottom: "12px" }}>
            <div style={{ color: "#4eb8ff", fontSize: "10px", fontWeight: 700, letterSpacing: "1px", marginBottom: "4px" }}>TEAM ID</div>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#00ffaa" }}>{order.team_id}</div>
          </div>
          <div style={{ marginBottom: "12px" }}>
            <div style={{ color: "#4eb8ff", fontSize: "10px", fontWeight: 700, letterSpacing: "1px", marginBottom: "4px" }}>TRANSACTION ID</div>
            <div style={{ fontSize: "12px", fontFamily: "monospace", color: "#ffd700" }}>{order.transaction_id}</div>
          </div>

          {/* Items */}
          <div style={{ borderTop: "1px solid #1e3a5f", paddingTop: "12px", marginBottom: "12px" }}>
            <div style={{ color: "#4eb8ff", fontSize: "10px", fontWeight: 700, letterSpacing: "1px", marginBottom: "8px" }}>ITEMS ORDERED</div>
            {order.items.map((item, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ fontSize: "12px" }}>{item.name} × {item.quantity}</span>
                <span style={{ fontSize: "12px", fontWeight: 700 }}>₹{(item.price * item.quantity).toFixed(0)}</span>
              </div>
            ))}
          </div>

          {/* Total */}
          <div style={{ borderTop: "2px solid #4eb8ff", paddingTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "14px", fontWeight: 700, color: "#4eb8ff" }}>TOTAL PAID</span>
            <span style={{ fontSize: "22px", fontWeight: 900, color: "#00ffaa" }}>₹{order.total_amount.toFixed(0)}</span>
          </div>

          {/* QR Code for refreshee scanner */}
          <div style={{ marginTop: "16px", display: "flex", justifyContent: "center" }}>
            <div style={{ background: "#fff", padding: "8px", borderRadius: "8px" }}>
              <QRCodeSVG value={`ORDER:${order.transaction_id}`} size={100} level="M" />
            </div>
          </div>
          <div style={{ textAlign: "center", marginTop: "6px", color: "#5a7a9a", fontSize: "9px" }}>
            Show this QR to collect your order
          </div>

          <div style={{ marginTop: "12px", color: "#5a7a9a", fontSize: "10px", textAlign: "center" }}>
            {new Date(order.created_at).toLocaleString()} · Status: Pending Verification
          </div>
        </div>

        {/* Footer */}
        <div style={{ background: "rgba(78,184,255,0.08)", padding: "12px 24px", textAlign: "center", color: "#4eb8ff", fontSize: "10px", letterSpacing: "1px" }}>
          THANK YOU — AARAMBHATHON 2.0 🚀
        </div>
      </div>

      <div className="flex gap-4 flex-wrap justify-center">
        <Button onClick={downloadReceipt} variant="hero" size="lg">
          <Download className="mr-2 h-5 w-5" />
          Download Receipt
        </Button>
        <Button onClick={onBack} variant="outline" size="lg">
          Back to Menu
        </Button>
      </div>
    </div>
  );
};

const Checkout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { cart, totalAmount } = location.state as { cart: CartItem[], totalAmount: number };

  const [userName, setUserName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [teamId, setTeamId] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<OrderData | null>(null);

  useEffect(() => {
    if (!cart || cart.length === 0) {
      toast.error("Cart is empty");
      navigate('/refreshments');
    }
  }, [cart, navigate]);

  const handleCompleteOrder = async () => {
    if (!userName.trim() || !phoneNumber.trim() || !teamId.trim()) {
      toast.error("Please fill all required fields");
      return;
    }

    if (!transactionId.trim()) {
      toast.error("Please enter transaction ID after payment");
      return;
    }

    setIsProcessing(true);

    const now = new Date().toISOString();
    const orderData = {
      user_name: userName,
      phone_number: phoneNumber,
      team_id: teamId,
      transaction_id: transactionId,
      items: cart.map(item => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity
      })),
      total_amount: totalAmount,
      payment_status: 'pending'
    };

    const { error } = await supabase
      .from('refreshment_orders')
      .insert([orderData]);

    setIsProcessing(false);

    if (error) {
      toast.error("Failed to place order. Please try again.");
      return;
    }

    const completedData = { ...orderData, created_at: now };
    setCompletedOrder(completedData);

    // Send order confirmation email (fire-and-forget)
    if (userName.trim()) {
      supabase.functions.invoke("send-email", {
        body: {
          type: "refreshment_order",
          to_email: `${teamId.trim()}@aarambhathon.local`, // placeholder - email not collected
          to_name: userName,
          data: {
            user_name: userName,
            phone_number: phoneNumber,
            team_id: teamId,
            transaction_id: transactionId,
            items: cart,
            total_amount: totalAmount,
          },
        },
      }).catch(() => {});
    }
  };

  const upiString = `upi://pay?pa=misterutsav@oksbi&pn=Aarambhathon&am=${totalAmount.toFixed(2)}&cu=INR&tn=Refreshments%20Order`;

  if (completedOrder) {
    return (
      <div className="min-h-screen py-20 px-4 relative overflow-hidden flex items-center justify-center">
        <div className="fixed inset-0 pointer-events-none" style={{ mixBlendMode: 'screen', opacity: 0.95, zIndex: 0 }}>
          <LaserFlow color="#4eb8ff" wispDensity={3.5} wispIntensity={10} wispSpeed={25} flowSpeed={0.6} verticalSizing={2.2} horizontalSizing={0.8} flowStrength={0.9} fogIntensity={0.95} fogScale={1.0} horizontalBeamOffset={0.22} verticalBeamOffset={0.0} />
        </div>
        <div className="relative z-10 w-full max-w-lg">
          <ReceiptView order={completedOrder} onBack={() => navigate('/refreshments')} />
        </div>
      </div>
    );
  }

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

      <div className="container mx-auto max-w-4xl relative z-10">
        <Button
          variant="ghost"
          onClick={() => navigate('/refreshments')}
          className="mb-6"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Menu
        </Button>

        <motion.h1
          className="text-4xl md:text-5xl font-bold text-center mb-12 glow-text-primary"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          Checkout
        </motion.h1>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Order Summary */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <Card className="bg-card/50 backdrop-blur-sm border-primary/30">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {cart?.map((item) => (
                  <div key={item.id} className="flex justify-between items-center p-3 bg-background/50 rounded">
                    <div className="flex-1">
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-sm text-muted-foreground">
                        ₹{item.price} × {item.quantity}
                      </p>
                    </div>
                    <p className="font-bold">₹{(item.price * item.quantity).toFixed(0)}</p>
                  </div>
                ))}
                <div className="pt-3 border-t border-primary/30">
                  <div className="flex justify-between items-center text-xl font-bold">
                    <span>Total:</span>
                    <span className="text-primary">₹{totalAmount.toFixed(0)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Payment & Details */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            {/* Customer Details */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/30">
              <CardHeader>
                <CardTitle>Your Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name *</Label>
                  <Input
                    id="name"
                    placeholder="Enter your name"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number *</Label>
                  <Input
                    id="phone"
                    placeholder="Enter phone number"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="teamId">Team ID *</Label>
                  <Input
                    id="teamId"
                    placeholder="Enter team ID"
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Payment QR */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/30">
              <CardHeader>
                <CardTitle>Payment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col items-center p-6 bg-white rounded-lg">
                  <QRCodeSVG
                    value={upiString}
                    size={200}
                    level="H"
                    includeMargin={true}
                  />
                </div>
                <div className="text-center space-y-2">
                  <p className="text-sm font-semibold">Scan QR to pay ₹{totalAmount.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">UPI ID: misterutsav@oksbi</p>
                  <p className="text-xs text-muted-foreground">Payee: Aarambhathon 2.0</p>
                </div>
                <Button
                  onClick={() => { window.location.href = upiString; }}
                  className="w-full"
                  variant="outline"
                >
                  Pay with UPI App
                </Button>
                <div className="space-y-2">
                  <Label htmlFor="txnId">Transaction ID *</Label>
                  <Input
                    id="txnId"
                    placeholder="Enter transaction ID after payment"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Enter the transaction ID from your payment app after completing the payment
                  </p>
                </div>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  size="lg"
                  onClick={handleCompleteOrder}
                  disabled={isProcessing}
                  variant="hero"
                >
                  {isProcessing ? "Processing..." : "Complete Order & Get Receipt"}
                </Button>
              </CardFooter>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
