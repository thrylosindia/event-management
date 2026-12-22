import { useEffect, useState } from "react";
import { persistPublicCache, restorePublicCache } from "@/lib/public-query-cache";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import SplashLoader from "@/components/SplashLoader";
import BackToTop from "@/components/BackToTop";
import { DialogHost } from "@/lib/dialogs";
import TeamStatus from "./pages/TeamStatus";
import Index from "./pages/Index";
import Refreshments from "./pages/Refreshments";
import Checkout from "./pages/Checkout";
import Participants from "./pages/Participants";
import Teams from "./pages/Teams";
import Certificate from "./pages/Certificate";
import Verify from "./pages/Verify";
import TeamResult from "./pages/TeamResult";
import Receipt from "./pages/Receipt";
import JudgeLogin from "./pages/JudgeLogin";
import JudgePanel from "./pages/JudgePanel";

import CoordinatorLogin from "./pages/CoordinatorLogin";
import CoordinatorDashboard from "./pages/CoordinatorDashboard";
import AttendanceLogin from "./pages/AttendanceLogin";
import AttendanceDashboard from "./pages/AttendanceDashboard";
import Finalists from "./pages/Finalists";
import RefresheeDashboard from "./pages/RefresheeDashboard";
import RefresheeLogin from "./pages/RefresheeLogin";
import Register from "./pages/Register";
import SubmitPPT from "./pages/SubmitPPT";
import ContactUs from "./pages/ContactUs";
import TermsAndConditions from "./pages/TermsAndConditions";
import RefundsAndCancellations from "./pages/RefundsAndCancellations";
import PresentationLogin from "./pages/PresentationLogin";
import PresentationManager from "./pages/PresentationManager";
import FileView from "./pages/FileView";
import TeamManagerLogin from "./pages/TeamManagerLogin";
import TeamManagerAdmin from "./pages/TeamManagerAdmin";
import TeamUpdate from "./pages/TeamUpdate";
import MemberConfirm from "./pages/MemberConfirm";
import NotFound from "./pages/NotFound";
import FoodVolunteer from "./pages/FoodVolunteer";
import FoodVolunteerLogin from "./pages/FoodVolunteerLogin";
import BroadcastLogin from "./pages/BroadcastLogin";
import BroadcastControlRoom from "./pages/BroadcastControlRoom";
import PresenterCameraman from "./pages/PresenterCameraman";
import BroadcastTV from "./pages/BroadcastTV";
import Rankings from "./pages/Rankings";
import BroadcastGraphicRouter from "./pages/broadcast/GraphicRouter";
import BroadcastCameraReceiver from "./pages/broadcast/BroadcastCameraReceiver";

const App = () => {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        // Data is treated as fresh for 60s and kept in memory for 30 min, so
        // route changes / remounts render from cache instead of refetching.
        staleTime: 60_000,
        gcTime: 30 * 60_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        // Limited backoff: never retry client (4xx / PGRST1xx) errors, at most
        // 2 retries for genuine transient failures — safe under traffic spikes.
        retry: (failureCount, error: any) => {
          const code = String(error?.code ?? "");
          if (code.startsWith("PGRST1") || code.startsWith("4")) return false;
          return failureCount < 2;
        },
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
      },
    },
  }));
  const [loaded, setLoaded] = useState(false);
  const [restored] = useState(() => { restorePublicCache(queryClient, window.localStorage); return true; });
  useEffect(() => {
    if (!restored) return;
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => persistPublicCache(queryClient, window.localStorage), 200);
    });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [queryClient, restored]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <DialogHost />
        {!loaded && <SplashLoader onComplete={() => setLoaded(true)} />}
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/refreshments" element={<Refreshments />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/participants" element={<Participants />} />
            <Route path="/teams" element={<Teams />} />
            <Route path="/team-status" element={<TeamStatus />} />
            <Route path="/certificate" element={<Certificate />} />
            <Route path="/file" element={<FileView />} />
            <Route path="/files/:assetId" element={<FileView />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/results/:token" element={<TeamResult />} />
            <Route path="/receipt/:token" element={<Receipt />} />
            <Route path="/judge-login" element={<JudgeLogin />} />
            <Route path="/judge" element={<JudgePanel />} />
            <Route path="/judgement-portal" element={<JudgePanel />} />
            <Route path="/judgement-portal/*" element={<JudgePanel />} />
            <Route path="/judges" element={<JudgePanel />} />
            <Route path="/judge-panel" element={<JudgePanel />} />
            <Route path="/judge-dashboard" element={<JudgePanel />} />
            <Route path="/judgement" element={<JudgePanel />} />

            <Route path="/coordinator-login" element={<CoordinatorLogin />} />
            <Route path="/coordinator-dashboard" element={<CoordinatorDashboard />} />
            <Route path="/attendance-login" element={<AttendanceLogin />} />
            <Route path="/attendance-dashboard" element={<AttendanceDashboard />} />
            <Route path="/finalists" element={<Finalists />} />
            <Route path="/refreshee-dashboard" element={<RefresheeDashboard />} />
            <Route path="/refreshee-login" element={<RefresheeLogin />} />
            <Route path="/register" element={<Register />} />
            <Route path="/submit-ppt" element={<SubmitPPT />} />
            <Route path="/contact-us" element={<ContactUs />} />
            <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
            <Route path="/refunds-and-cancellations" element={<RefundsAndCancellations />} />
            <Route path="/presentation-login" element={<PresentationLogin />} />
            <Route path="/presentation-manager" element={<PresentationManager />} />
            <Route path="/team-manager-login" element={<TeamManagerLogin />} />
            <Route path="/team-manager-admin" element={<TeamManagerAdmin />} />
            <Route path="/team-update" element={<TeamUpdate />} />
            <Route path="/food-distribution-volunteer" element={<FoodVolunteer />} />
            <Route path="/food-volunteer-login" element={<FoodVolunteerLogin />} />
            <Route path="/member-confirm" element={<MemberConfirm />} />

            {/* Aarambhathon live broadcast */}
            <Route path="/broadcast-login" element={<BroadcastLogin />} />
            <Route path="/directors" element={<BroadcastControlRoom />} />
            <Route path="/directors-coordinator-manager" element={<BroadcastControlRoom />} />
            <Route path="/presenter-cameraman" element={<PresenterCameraman />} />
            <Route path="/tv" element={<BroadcastTV />} />
            <Route path="/broadcast/graphics" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/live-bug" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/lower-third" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/speaker" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/session" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/countdown" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/qr" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/statistics" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/announcement" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/sponsor" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/ticker" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/fullscreen" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/rankings" element={<BroadcastGraphicRouter />} />
            <Route path="/broadcast/overlay" element={<BroadcastGraphicRouter />} />
            <Route path="/rankings" element={<Rankings />} />
            <Route path="/broadcast/camera-receiver" element={<BroadcastCameraReceiver />} />

            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <BackToTop />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
