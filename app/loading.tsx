import { PageGhost } from "@/components/player/console-skeleton";

/** Fallback frame for every route without a closer one, streamed on click. */
export default function Loading() {
  return <PageGhost />;
}
