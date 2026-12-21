import { motion, useReducedMotion, type Transition } from "motion/react";
import { useId } from "react";
import { EASE_IN_OUT, EASE_OUT } from "./ease";
const LIFT = -3.5;
const SWING = -34;
const SEAT = 1;
const CLOSE: Transition = { duration: 0.5, ease: EASE_OUT, times: [0, 0.42, 0.7, 1] };
const OPEN: Transition = { duration: 0.46, ease: EASE_OUT, times: [0, 0.14, 0.42, 1] };
const KNOCK: Transition = { duration: 0.5, ease: EASE_OUT, times: [0, 0.62, 0.78, 1] };
const TWIST = { duration: 0.34, ease: EASE_IN_OUT } as const;
const FILL = { duration: 0.2, ease: EASE_OUT } as const;
const FILL_DELAY = 0.3;
const TWIST_DELAY = 0.34;

const KEYHOLE = (
  <>
    <circle cx="12" cy="15.25" r="1.5" stroke="none" />
    <path d="M12 15.25v2.5" strokeWidth={1.6} />
  </>
);

export function LockIcon({locked, enabled}: {locked: boolean; enabled: boolean}) {
  const reduce = Boolean(useReducedMotion()) || !enabled;
  const mask = `lock-keyhole-${useId().replace(/:/g, "")}`;

  const instant = { duration: 0 };
  const shackle = reduce
    ? { y: 0, rotate: locked ? 0 : SWING }
    : locked
      ? { y: [LIFT, LIFT, SEAT, 0], rotate: [SWING, 0, 0, 0] }
      : { y: [0, 0.75, LIFT, LIFT], rotate: [0, 0, 0, SWING] };
  const body = reduce || !locked ? { y: 0 } : { y: [0, 0, 0.75, 0] };
  const twist = reduce ? { rotate: 0 } : { rotate: [0, locked ? 90 : -90, 0] };
  const twistTransition = reduce ? instant : { ...TWIST, delay: locked ? TWIST_DELAY : 0 };
  const fill = locked ? 1 : 0;
  const fillTransition = { ...FILL, delay: locked && !reduce ? FILL_DELAY : 0 };
  const keyholeOrigin = { transformBox: "fill-box", originX: 0.5, originY: 0.375 } as const;

  return (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        width={18} height={18} overflow="visible"
      >
        <defs>
          
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="white" stroke="none" />
            <motion.g
              fill="black"
              stroke="black"
              style={keyholeOrigin}
              initial={false}
              animate={twist}
              transition={twistTransition}
            >
              {KEYHOLE}
            </motion.g>
          </mask>
        </defs>
        <motion.path
          d="M8 11V7a4 4 0 0 1 8 0v4"
          style={{ transformBox: "fill-box", originX: 1, originY: 1 }}
          initial={false}
          animate={shackle}
          transition={reduce ? instant : locked ? CLOSE : OPEN}
        />
        <motion.g initial={false} animate={body} transition={reduce ? instant : KNOCK}>
          <motion.rect
            x="4.5"
            y="11"
            width="15"
            height="10"
            rx="2"
            fill="currentColor"
            stroke="none"
            mask={`url(#${mask})`}
            initial={false}
            animate={{ fillOpacity: fill }}
            transition={fillTransition}
          />
          <rect x="4.5" y="11" width="15" height="10" rx="2" />
          
          <motion.g
            fill="currentColor"
            stroke="currentColor"
            style={keyholeOrigin}
            initial={false}
            animate={{ ...twist, opacity: 1 - fill }}
            transition={{ rotate: twistTransition, opacity: fillTransition }}
          >
            {KEYHOLE}
          </motion.g>
        </motion.g>
      </svg>
  );
}
