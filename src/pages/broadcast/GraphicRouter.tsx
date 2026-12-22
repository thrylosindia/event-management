import { useEffect, type ComponentType } from "react";
import {
  LiveBugGfx,
  LowerThirdGfx,
  SpeakerGfx,
  SessionGfx,
  CountdownGfx,
  QrGfx,
  StatisticsGfx,
  AnnouncementGfx,
  SponsorGfx,
  TickerGfx,
  FullscreenGfx,
  OverlayGfx,
} from "./graphics";
import RankingsGfx from "./RankingsGfx";

const MAP: Record<string, ComponentType> = {
  "/broadcast/live-bug": LiveBugGfx,
  "/broadcast/lower-third": LowerThirdGfx,
  "/broadcast/speaker": SpeakerGfx,
  "/broadcast/session": SessionGfx,
  "/broadcast/countdown": CountdownGfx,
  "/broadcast/qr": QrGfx,
  "/broadcast/statistics": StatisticsGfx,
  "/broadcast/announcement": AnnouncementGfx,
  "/broadcast/sponsor": SponsorGfx,
  "/broadcast/ticker": TickerGfx,
  "/broadcast/fullscreen": FullscreenGfx,
  "/broadcast/rankings": RankingsGfx,
  "/broadcast/overlay": OverlayGfx,
};

export default function BroadcastGraphicRouter() {
  useEffect(() => {
    document.title = "Aarambhathon Live Graphics";
    return () => { document.title = "Aarambhathon"; };
  }, []);

  const Component = MAP[window.location.pathname] ?? OverlayGfx;
  return <Component />;
}
