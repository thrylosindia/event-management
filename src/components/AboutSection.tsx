import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import ScrollReveal from './ScrollReveal';

const AboutSection = () => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start']
  });

  // Transform scroll progress to control text visibility
  const textOpacity = useTransform(scrollYProgress, [0, 0.2, 0.8, 1], [0, 1, 1, 0]);

  // Split text into words for word-by-word animation
const mainText = `
AARAMBHATHON 2025 – Launch Visions, Shape Destinies

✨ Hey Innovators! Tech TribeX, in collaboration with K.R. Mangalam University, proudly announces Aarambhathon—an exclusive hackathon designed specially for first-year students!

💡📅 Date: 14th November 2025

🏆 Prizes: ₹10,000+ Cash Rewards

🚀 Eligibility: Open only for First-Year College Students (KRMU)

It’s time to showcase your coding, creativity, and problem-solving skills. Team up, brainstorm, and build impactful tech solutions that can make a difference!

Why Join Aarambhathon?
🌟 Compete with the brightest first-year minds
🥇 Win exciting cash prizes & recognition
🚀 Kickstart your hackathon journey
🤝 Learn, collaborate, and grow with peers
🎯 Top teams will get direct entry into HackKRMU!

💥 Don’t miss your first-ever hackathon experience — this is where your innovation journey begins!
📞
`.trim();

const mainParagraphs = mainText.split('\n').filter(Boolean);
  
  const mainWords = mainText.split(' ');

  // Define secondaryText or leave it empty if not needed
  const secondaryText = '';
  const secondaryWords = secondaryText.split(' ');

  // Create word animation function
  const createWordAnimation = (index: number, totalWords: number) => {
    const wordStart = 0.3 + (index / totalWords) * 0.4;
    const wordEnd = wordStart + 0.1;
    return useTransform(scrollYProgress, [wordStart, wordEnd], [0, 1]);
  };

  return (
    <section ref={ref} className="py-32 relative overflow-hidden bg-background">
      <div className="absolute inset-0 bg-gradient-to-b from-background via-card/20 to-background" />
      
      <div className="container mx-auto px-8 relative z-14">
        <ScrollReveal direction="up">
          <div className="text-center mb-18">
            {/* To change the main heading font size, adjust the text-6xl and md:text-7xl classes below */}
            <motion.h2 
              className="text-6xl md:text-7xl font-bold mb-8 text-foreground"
              style={{ opacity: textOpacity, fontFamily: "'FC Fast', 'sans-serif'" }}
            >
              AARAMBHATHON
            </motion.h2>
          </div>
        </ScrollReveal>

        <ScrollReveal direction="up">
          <motion.div 
            className="max-w-6xl mx-auto text-center"
            style={{ opacity: textOpacity }}
          >
            {/* To change the main paragraph font size, adjust the text-2xl and md:text-3xl classes below */}
            <div className="text-4xl md:text-5xl leading-relaxed mb-12 space-y-4">
              {mainWords.map((word, index) => {
                const wordOpacity = createWordAnimation(index, mainWords.length);
                return (
                  <motion.span
                    key={index}
                    style={{ 
                      color: useTransform(wordOpacity, [0, 1], ['rgba(20, 20, 20, 1)', 'rgba(255, 255, 255, 1)'])
                    }}
                    className="inline-block mr-1"
                  >
                    {word === 'Aarambhathon' && index < mainWords.length - 1 ? (
                      <>
                        <span className="text-gradient font-semibold">{word}</span>
                        {/* Skip the next two words as they are part of the gradient text */}
                      </>
                    ) : word === 'with' || word === 'other' || word === 'gamers.' ? null : word}
                    {/* Add a line break after each sentence-ending period */}
                    {/[.!?]$/.test(word) ? <br /> : null}
                  </motion.span>
                );
              })}
            </div>
            
            {/* To change the secondary paragraph font size, adjust the text-xl and md:text-2xl classes below */}
            <div className="text-xl md:text-2xl leading-relaxed space-y-4">
              {secondaryWords.map((word, index) => {
                const wordOpacity = createWordAnimation(index + mainWords.length, mainWords.length + secondaryWords.length);
                return (
                  <motion.span
                    key={index}
                    style={{ 
                      color: useTransform(wordOpacity, [0, 1], ['rgba(0, 0, 0, 0.4)', 'rgba(255, 255, 255, 1)'])
                    }}
                    className="inline-block mr-1"
                  >
                    {word}
                    {/* Add a line break after each sentence-ending period */}
                    {/[.!?]$/.test(word) ? <br /> : null}
                  </motion.span>
                );
              })}
            </div>

            {/* Floating Game Elements */}
            <div className="relative mt-16">
              {[...Array(0)].map((_, i) => (
                <motion.div
                  key={i}
                  className="absolute"
                  style={{
                    left: `${20 + (i * 12)}%`,
                    top: `${Math.sin(i) * 50 + 50}px`,
                  }}
                  animate={{
                    y: [0, -20, 0],
                    rotateZ: [0, 5, -5, 0],
                  }}
                  transition={{
                    duration: 3 + Math.random() * 2,
                    repeat: Infinity,
                    delay: i * 0.3
                  }}
                >
                  <div className="w-12 h-12 bg-gradient-primary rounded-lg shadow-elegant opacity-60" />
                </motion.div>
              ))}
            </div>
          </motion.div>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default AboutSection;