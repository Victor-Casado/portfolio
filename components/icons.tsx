type IconProps = React.SVGProps<SVGSVGElement>;

const base = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const ArrowUpRight = (props: IconProps) => (
  <svg {...base} {...props}><path d="M7 17 17 7M7 7h10v10" /></svg>
);

export const Play = (props: IconProps) => (
  <svg {...base} {...props}><path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" /></svg>
);

export const ArrowLeft = (props: IconProps) => (
  <svg {...base} {...props}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
);

export const ArrowRight = (props: IconProps) => (
  <svg {...base} {...props}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

export const Message = (props: IconProps) => (
  <svg {...base} {...props}><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z" /></svg>
);

export const Reset = (props: IconProps) => (
  <svg {...base} {...props}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
);

export const Send = (props: IconProps) => (
  <svg {...base} {...props}><path d="m22 2-7 20-4-9-9-4 20-7Z" /><path d="M22 2 11 13" /></svg>
);

export const Phone = (props: IconProps) => (
  <svg {...base} {...props}><path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z" /></svg>
);

export const Mail = (props: IconProps) => (
  <svg {...base} {...props}><path d="M3.5 5.5h17v13h-17zM4 6.5l8 6.5 8-6.5" /></svg>
);
