import { redirect } from "next/navigation";

export const metadata = { title: "Matches" };

/** The old Schedule page: matches and the week now live on Play; applications on Find groups. */
export default async function PlayerMatchesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  redirect(tab === "applications" ? "/groups?tab=applications" : "/fields?view=matches#matches");
}
