import Hero from "@/components/Hero";
import About from "@/components/About";
import Rules from "@/components/Rules";
import WhyParticipate from "@/components/WhyParticipate";
import Stats from "@/components/Stats";
import Themes from "@/components/Themes";
import Sponsors from "@/components/Sponsors";
import PastHighlights from "@/components/PastHighlights";
import Mentors from "@/components/Mentors";
import Judges from "@/components/Judges";
import Features from "@/components/Features";
import Timeline from "@/components/Timeline";
import Venue from "@/components/Venue";
import Prizes from "@/components/Prizes";
import SubmitSection from "@/components/SubmitSection";
import FinalistsWinnersSection from "@/components/FWSection";
import Winners from "@/components/Winners";
import Announcements from "@/components/Announcements";
import Certificates from "@/components/Certificates";
import RefreshmentsSection from "@/components/RefreshmentsSection";
import FAQ from "@/components/FAQ";
import Coordinators from "@/components/Coordinators";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import LiveCounter from "@/components/LiveCounter";
import Highlights from "@/components/Highlights";
import Gallery from "@/components/Gallery";
import FeedbackForm from "@/components/FeedbackForm";
import NotificationBanner from "@/components/NotificationBanner";
import TeamFinder from "@/components/TeamFinder";
import TeamEditor from "@/components/TeamEditor";
import LivePoll from "@/components/LivePoll";
import ParallaxSection from "@/components/ParallaxSection";
import ScrollReveal from "@/components/ScrollReveal";
import EventPulse from "@/components/EventPulse";
import CommunityWall from "@/components/CommunityWall";
import LiveAnnouncements from "@/components/LiveAnnouncements";
import { useFeatureFlags } from "@/hooks/use-feature-flags";

const Reveal = ({
  children,
  delay = 0,
  direction = "up",
}: {
  children: React.ReactNode;
  delay?: number;
  direction?: "up" | "down" | "left" | "right";
}) => (
  <ScrollReveal direction={direction} delay={delay} duration={0.7}>
    {children}
  </ScrollReveal>
);

const Index = () => {
  const { isOn } = useFeatureFlags();
  return (
    <div className="min-h-screen overflow-x-hidden">
      <NotificationBanner />
      <Hero />
      <LiveAnnouncements />
      <ParallaxSection speed={0.16}>
        <Reveal>
          <About />
        </Reveal>
      </ParallaxSection>
      <Reveal direction="left">
        <Highlights />
      </Reveal>
      <Reveal direction="right">
        <Rules />
      </Reveal>
      <Reveal>
        <SubmitSection />
      </Reveal>
      <Reveal>
        <FinalistsWinnersSection />
      </Reveal>
      <Reveal direction="left">
        <WhyParticipate />
      </Reveal>
      <Reveal>
        <Stats />
      </Reveal>
      <ParallaxSection speed={0.12}>
        <Reveal>
          <Themes />
        </Reveal>
      </ParallaxSection>
      <Reveal>
        <LiveCounter />
      </Reveal>
      {isOn("event_pulse") && (
        <Reveal>
          <EventPulse />
        </Reveal>
      )}
      <Reveal direction="right">
        <Sponsors />
      </Reveal>
      <Reveal>
        <Gallery />
      </Reveal>
      <Reveal direction="left">{isOn("team_finder") && <TeamFinder />}</Reveal>
      <Reveal>{isOn("team_editor") && <TeamEditor />}</Reveal>
      <Reveal direction="right">{isOn("live_poll") && <LivePoll />}</Reveal>
      {isOn("community_wall") && (
        <Reveal>
          <CommunityWall />
        </Reveal>
      )}
      <Reveal>
        <PastHighlights />
      </Reveal>
      <Reveal direction="left">
        <Mentors />
      </Reveal>
      <Reveal direction="right">
        <Judges />
      </Reveal>
      <Reveal>
        <Features />
      </Reveal>
      <Reveal>
        <Timeline />
      </Reveal>
      <ParallaxSection speed={0.18}>
        <Reveal>
          <Venue />
        </Reveal>
      </ParallaxSection>
      <ParallaxSection speed={0.14}>
        <Reveal>
          <Prizes />
        </Reveal>
      </ParallaxSection>
      <Reveal>
        <Winners />
      </Reveal>
      <Reveal direction="left">
        <Announcements />
      </Reveal>
      <Reveal direction="right">
        <Certificates />
      </Reveal>
      <Reveal>
        <RefreshmentsSection />
      </Reveal>
      <Reveal>
        <FeedbackForm />
      </Reveal>
      <Reveal>
        <FAQ />
      </Reveal>

      <Reveal>
        <Contact />
        {isOn("coordinators_section") && <Coordinators />}
      </Reveal>
      <Footer />
    </div>
  );
};

export default Index;
