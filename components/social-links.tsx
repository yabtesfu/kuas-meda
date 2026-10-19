// Kuas Meda's own channels, shared by the landing hero and the footer.
// Lucide carries no brand marks, so the four logos are drawn inline; email
// uses lucide's Mail at the call site.

export const SOCIAL_LINKS = [
  { key: "instagram", label: "Instagram", href: "https://www.instagram.com/ethiookuasmeda/" },
  { key: "facebook", label: "Facebook", href: "https://web.facebook.com/profile.php?id=61595717963267" },
  { key: "email", label: "Email", href: "mailto:ethiookuasmeda@gmail.com" },
  { key: "whatsapp", label: "WhatsApp", href: "https://wa.me/251951353153" },
  { key: "telegram", label: "Telegram", href: "https://t.me/Kuas_med" },
] as const;

export type SocialKey = (typeof SOCIAL_LINKS)[number]["key"];

export function SocialIcon({
  name,
  className,
}: {
  name: Exclude<SocialKey, "email">;
  className?: string;
}) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "instagram":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg {...common}>
          <path d="M14 8.5V6.8c0-1 .6-1.8 1.8-1.8H18V2h-2.8C12.4 2 11 3.9 11 6.4V8.5H8.5V12H11v10h3V12h2.6l.5-3.5H14z" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg {...common}>
          <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.3l-4.5 1.2z" />
          <path d="M9.3 8.3c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .6.4l.8 1.8c.1.2.1.4 0 .6l-.5.7c-.1.2-.2.3 0 .6a6 6 0 0 0 3 2.6c.2.1.4.1.5-.1l.7-.8c.2-.2.4-.2.6-.1l1.8.9c.3.1.4.2.4.4a2.2 2.2 0 0 1-1.6 2.1c-.5.1-1.1.2-3-.6a9.6 9.6 0 0 1-4.3-3.9c-.9-1.6-.8-2.6-.2-3.6z" />
        </svg>
      );
    case "telegram":
      return (
        <svg {...common}>
          <path d="M21.5 3.5L2.8 10.7c-1 .4-1 1.1 0 1.4l4.7 1.5 1.8 5.6c.2.6.5.7 1 .4l2.6-2.1 4.9 3.6c.9.5 1.5.2 1.7-.8l3-14.3c.3-1.3-.4-1.8-1.5-1.3z" />
          <path d="M7.5 13.6l9.6-6" />
        </svg>
      );
  }
}
