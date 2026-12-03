"use client";
import { motion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Rises into view once when scrolled to. Reduced-motion users get a plain fade (MotionConfig drops the movement). */
export function Reveal({ children, delay = 0, className, as = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "li" }) {
  const M = as === "li" ? motion.li : motion.div;
  return (
    <MotionConfig reducedMotion="user">
      <M
        className={className}
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
        transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </M>
    </MotionConfig>
  );
}
