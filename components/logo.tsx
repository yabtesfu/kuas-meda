import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  href = "/",
}: {
  className?: string;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2 font-extrabold", className)}
    >
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-pitch text-white">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 2c.6 0 1.2.06 1.76.17L12 5.6 10.24 4.2A8 8 0 0112 4zm-3.9.9L10.6 6.7 9.5 10H6.2l-1-2.9A8 8 0 018.1 4.9zM4.2 9.3l2.2.3 1.1 3.2-1.8 2.3-1.4-.4A8 8 0 014 12c0-.93.16-1.83.45-2.66l-.25-.04zM7 18.6a8 8 0 01-.9-.86l1.3.2.7 1.6c-.38-.28-.75-.6-1.1-.94zm5 2.4c-.62 0-1.23-.07-1.8-.2l-.9-2 .9-1.2h3.6l.9 1.2-.9 2c-.58.13-1.18.2-1.8.2zm4.9-1.5l.7-1.6 1.3-.2c-.6.66-1.28 1.23-2 1.8zm2.9-4.1l-1.4.4-1.8-2.3 1.1-3.2 2.2-.3.05.04c.29.83.45 1.73.45 2.66 0 .93-.16 1.83-.85 3zM9.9 14l-1-2.9L12 9l3.1 2.1-1 2.9H9.9z" />
        </svg>
      </span>
      <span className="text-lg tracking-tight">
        Kuas<span className="text-pitch">Meda</span>
      </span>
    </Link>
  );
}
