export const authEase = [0.4, 0, 0.2, 1] as const;

export const pressSpring = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 32,
  mass: 0.7,
};

export const enterParent = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.035, delayChildren: 0.02 },
  },
};

export const enterItem = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: authEase },
  },
};
