import React, { useRef, useState, useEffect } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue,
  AnimatePresence,
  useReducedMotion
} from "framer-motion";

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];

/**
 * Hairline scroll progress indicator fixed to the top edge of the viewport.
 */
export const ScrollProgressBar = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001
  });

  return (
    <motion.div
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2px] bg-white/80 origin-left z-[60] pointer-events-none"
    />
  );
};

/**
 * Quiet, purposeful scroll-triggered entrance with exponential ease-out.
 */
export const ScrollReveal = ({
  children,
  delay = 0,
  y = 18,
  className = ""
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.6, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * Scroll-linked 3D perspective container that unfolds into a flat, crisp plane
 * as the user scrolls it into view, with optional subtle pointer-driven 3D tilt.
 */
export const Perspective3DShowcase = ({
  children,
  className = "",
  interactiveTilt = true
}) => {
  const containerRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 92%", "center 52%"]
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    mass: 0.6
  });

  const scrollRotateX = useTransform(smoothProgress, [0, 1], [14, 0]);
  const scrollScale = useTransform(smoothProgress, [0, 1], [0.94, 1]);
  const scrollY = useTransform(smoothProgress, [0, 1], [36, 0]);
  const scrollOpacity = useTransform(smoothProgress, [0, 0.35, 1], [0.55, 0.9, 1]);

  // Subtle pointer-driven 3D tilt
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const tiltX = useSpring(useTransform(mouseY, [-0.5, 0.5], [2.5, -2.5]), {
    stiffness: 180,
    damping: 26
  });
  const tiltY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-3, 3]), {
    stiffness: 180,
    damping: 26
  });

  const handleMouseMove = (e) => {
    if (!interactiveTilt || shouldReduceMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ perspective: "1200px" }}
      className={className}
    >
      <motion.div
        style={{
          rotateX: scrollRotateX,
          scale: scrollScale,
          y: scrollY,
          opacity: scrollOpacity,
          transformStyle: "preserve-3d"
        }}
      >
        <motion.div
          style={
            interactiveTilt
              ? { rotateX: tiltX, rotateY: tiltY, transformStyle: "preserve-3d" }
              : undefined
          }
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  );
};

/**
 * Floating scroll-aware navigation pill that surfaces once the user scrolls past the hero.
 */
export const FloatingScrollNav = ({ items = [], ctaLabel, onCtaClick }) => {
  const [visible, setVisible] = useState(false);
  const [activeId, setActiveId] = useState("");
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setVisible(y > 300);

      let current = "";
      for (const item of items) {
        if (!item.sectionId) continue;
        const el = document.getElementById(item.sectionId);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= window.innerHeight * 0.45) {
            current = item.sectionId;
          }
        }
      }
      setActiveId(current);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [items]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.nav
          aria-label="Floating section navigation"
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
          transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-full bg-[#121216]/90 backdrop-blur-md border border-[#27272a] shadow-[0_16px_40px_rgba(0,0,0,0.65)]"
        >
          {items.map((item) => {
            const isActive = item.sectionId && activeId === item.sectionId;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-[#222228] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {ctaLabel && onCtaClick && (
            <>
              <span className="h-4 w-px bg-[#27272a] mx-1" aria-hidden="true" />
              <button
                type="button"
                onClick={onCtaClick}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white text-black hover:bg-zinc-200 transition-colors whitespace-nowrap"
              >
                {ctaLabel}
              </button>
            </>
          )}
        </motion.nav>
      )}
    </AnimatePresence>
  );
};
