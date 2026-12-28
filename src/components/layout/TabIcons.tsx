// Same drawings as the lucide icons, split into parts so each one can be animated.
import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement>;

const Svg = (props: Props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" overflow="visible" aria-hidden="true" {...props} />
);

export const MedalIcon = (props: Props) => (
  <Svg {...props}>
    <path className="m-ribbon" d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/>
    <circle className="m-disc" cx="12" cy="8" r="6"/>
    <path className="fx m-rays" fill="none" d="M3.5 8h-3M20.5 8h3M5.5 2.500 3.500.5M18.500 2.500l2-2M5.500 13.500l-2 2M18.500 13.500l2 2"/>
  </Svg>
);

export const LiftIcon = (props: Props) => (
  <Svg {...props}>
    <g className="d-bar"><path className="d-top" d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/>
    <path className="d-top" d="m20.1 3.9 1.4-1.4"/>
    <path className="d-low" d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/>
    <path className="d-low" d="m2.5 21.5 1.4-1.4"/>
    <path d="m9.6 14.4 4.8-4.8"/>
    </g><path className="fx d-lines" fill="none" d="M6 20v3M12 21v3M18 20v3"/>
  </Svg>
);

export const SparkIcon = (props: Props) => (
  <Svg {...props}>
    <path className="s-big" d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/>
    <path className="s-plus" d="M20 2v4M22 4h-4"/>
    <circle className="s-dot" cx="4" cy="20" r="2"/>
  </Svg>
);

export const PersonIcon = (props: Props) => (
  <Svg {...props}>
    <path className="u-body" d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
    <circle className="u-head" cx="12" cy="7" r="4"/>
    <path className="fx u-hand" fill="none" d="M19 15c2.500-1 3.500-3.500 3-7M20 7.500l2.200.3 1.3-1.800"/>
  </Svg>
);
