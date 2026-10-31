import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { getBookableFieldsWithAvailableSlots } from "@/lib/data/fields";
import { getConsoleCounts } from "@/lib/data/player";
import {
  PlayerShell,
  PlayerPageHead,
} from "@/components/player/player-shell";
import { getServerT } from "@/lib/i18n-server";
import { CreateGroupForm } from "./create-group-form";

export const metadata = { title: "Create a group" };

/**
 * Create a group. Players only (RLS + server gate). Only offers pitches that
 * are actually bookable, a field its operator has marked out of service or
 * under construction can't host a new group.
 */
export default async function CreateGroupPage() {
  const { user, profile } = await requireRole("player");
  const { t } = await getServerT();
  const [fields, { duesOwed, notifCount, friendRequests }] = await Promise.all([
    getBookableFieldsWithAvailableSlots(),
    getConsoleCounts(user.id),
  ]);

  return (
    <PlayerShell
      profile={profile}
      duesOwed={duesOwed}
      notifCount={notifCount}
      friendRequests={friendRequests}
      title="Create a group"
      titleAm="ቡድን ይፍጠሩ"
    >
      <PlayerPageHead
        title={t("Create a group", "ቡድን ይፍጠሩ")}
        actions={
          <Link href="/groups" className="pk-ghostbtn">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("Back to groups", "ወደ ቡድኖች ተመለስ")}
          </Link>
        }
      />
      <CreateGroupForm fields={fields} embedded />
    </PlayerShell>
  );
}
