import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container flex max-w-md flex-col items-center justify-center py-28 text-center">
      <p className="text-6xl font-extrabold text-pitch">404</p>
      <h1 className="mt-4 text-2xl font-bold">Off the pitch</h1>
      <p className="mt-2 text-muted-foreground">
        We couldn&apos;t find that page. Let&apos;s get you back in the game.
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/fields">Browse fields</Link>
        </Button>
      </div>
    </div>
  );
}
