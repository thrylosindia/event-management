import { TransparentStage } from "@/components/broadcast/GraphicShell";
import RankingReveal from "@/components/broadcast/RankingReveal";
import { useBroadcastState } from "@/lib/broadcast";

/** OBS Browser Source: 1920x1080, transparent, full-screen rankings show. */
export default function RankingsGfx() {
  const { state } = useBroadcastState();
  return (
    <TransparentStage>
      <RankingReveal state={state} variant="obs" />
    </TransparentStage>
  );
}
