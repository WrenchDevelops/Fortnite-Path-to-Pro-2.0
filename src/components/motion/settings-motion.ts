export const settingsEase = [0.4, 0, 0.2, 1] as const;

export const toggleSpring = {
  type: 'spring' as const,
  stiffness: 540,
  damping: 36,
  mass: 0.62,
};

export const navSpring = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 42,
  mass: 0.8,
};

export const iconSpring = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 32,
  mass: 0.6,
};

export const pageVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.036, delayChildren: 0.02 } },
};

export const pageVariantsReduced = {
  hidden: {},
  show: { transition: { duration: 0 } },
};

export const sectionVariants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.12, ease: settingsEase } },
};

export const sectionVariantsReduced = {
  hidden: { opacity: 1, y: 0 },
  show: { opacity: 1, y: 0, transition: { duration: 0 } },
};

export const headingVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: settingsEase } },
};

export const headingVariantsReduced = {
  hidden: { opacity: 1, y: 0 },
  show: { opacity: 1, y: 0, transition: { duration: 0 } },
};
