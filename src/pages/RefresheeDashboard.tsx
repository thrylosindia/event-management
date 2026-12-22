import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { LogOut, Scan, Camera, Package, Phone, Users, Hash } from "lucide-react";
import QrCameraScanner from "@/components/QrCameraScanner";
import { motion, AnimatePresence } from "framer-motion";
import LaserFlow from "@/components/LaserFlow";

interface OrderResult {
  id: string;
  user_name: string;
  phone_number: string;
  team_id: string;
  items: any[];
  total_amount: number;
  payment_status: string;
  transaction_id: string;
  created_at: string;
}

const RefresheeDashboard = () => {
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [order, setOrder] = useState<OrderResult | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const otpAuth = sessionStorage.getItem("otp_authenticated");
    if (!otpAuth) {
      navigate("/refreshee-login");
      return;
    }
  };

  const handleScan = async (data: any) => {
    if (!data) return;
    const scannedData = typeof data === 'string' ? data : data?.text || data?.data;
    if (!scannedData) return;

    setScanning(false);

    // Parse order ID from QR
    let orderId = scannedData;
    if (scannedData.startsWith("ORDER:")) {
      orderId = scannedData.replace("ORDER:", "");
    }

    // Try to find order by ID first, then by transaction_id
    let result = null;
    const { data: byId } = await supabase.from("refreshment_orders").select("*").eq("id", orderId).maybeSingle();
    if (byId) {
      result = byId;
    } else {
      const { data: byTxn } = await supabase.from("refreshment_orders").select("*").eq("transaction_id", orderId).maybeSingle();
      result = byTxn;
    }

    if (!result) {
      toast.error("Order not found");
      return;
    }

    const items = Array.isArray(result.items) ? result.items : [];
    setOrder({ ...result, items } as OrderResult);
    toast.success("Order found!");
  };

  const handleError = (err: any) => {
    console.error("QR Scanner Error:", err);
  };

  const handleLogout = async () => {
    sessionStorage.removeItem("otp_authenticated");
    navigate("/refreshee-login");
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none" style={{ mixBlendMode: 'screen', opacity: 0.9, zIndex: 0 }}>
        <LaserFlow color="#4eb8ff" wispDensity={3} wispIntensity={8} wispSpeed={20} flowSpeed={0.5} verticalSizing={2} horizontalSizing={0.8} flowStrength={0.8} fogIntensity={0.9} fogScale={1.0} horizontalBeamOffset={0.2} verticalBeamOffset={0.0} />
      </div>

      <div className="relative z-10 p-4 max-w-2xl mx-auto space-y-6 pt-8">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold glow-text-primary">Refreshee Scanner</h1>
          <Button onClick={handleLogout} variant="outline" size="sm">
            <LogOut className="w-4 h-4 mr-2" /> Logout
          </Button>
        </div>

        <AnimatePresence mode="wait">
          {!order ? (
            <motion.div key="scanner" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <Card className="bg-card/60 backdrop-blur-sm border-primary/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Scan className="h-5 w-5 text-primary" /> Scan Order QR
                  </CardTitle>
                  <CardDescription>Scan the QR code from the customer's receipt</CardDescription>
                </CardHeader>
                <CardContent>
                  {!scanning ? (
                    <div className="text-center space-y-4">
                      <div className="p-8 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5">
                        <Camera className="w-16 h-16 mx-auto mb-4 text-primary opacity-60" />
                        <p className="text-muted-foreground">Tap to start scanning</p>
                      </div>
                      <Button onClick={() => setScanning(true)} className="w-full h-12 text-lg" size="lg">
                        <Camera className="w-5 h-5 mr-2" /> Start Scanning
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="relative border-4 border-primary rounded-xl overflow-hidden">
                        <QrCameraScanner onResult={handleScan} onError={handleError} />
                      </div>
                      <Button onClick={() => setScanning(false)} variant="outline" className="w-full">
                        Cancel
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ) : (
            <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <Card className="bg-card/60 backdrop-blur-sm border-secondary/40 glow-border-secondary">
                <CardHeader className="bg-gradient-to-r from-secondary/20 to-primary/10 rounded-t-lg">
                  <CardTitle className="text-2xl glow-text-secondary">Order Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <Users className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-xs text-muted-foreground">Name</p>
                        <p className="font-bold">{order.user_name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <Phone className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-xs text-muted-foreground">Phone</p>
                        <p className="font-bold">{order.phone_number}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <Hash className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-xs text-muted-foreground">Team ID</p>
                        <p className="font-bold text-secondary">{order.team_id}</p>
                      </div>
                    </div>
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <Package className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-xs text-muted-foreground">Items</p>
                        <p className="font-bold">{order.items.length} items</p>
                      </div>
                    </div>
                  </div>

                  <div className="border border-primary/20 rounded-lg overflow-hidden">
                    <div className="bg-primary/10 px-4 py-2 font-bold text-sm">Items Ordered</div>
                    {order.items.map((item: any, i: number) => (
                      <div key={i} className="flex justify-between px-4 py-3 border-t border-primary/10">
                        <span>{item.name} × {item.quantity}</span>
                      </div>
                    ))}
                  </div>

                  <Button onClick={() => { setOrder(null); setScanning(false); }} className="w-full" size="lg">
                    Scan Next Order
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default RefresheeDashboard;
