import { formatBirr } from "@/lib/utils";

type T = (en: string, am: string) => string;

/**
 * The database's refusals (migration-lasting-groups-2.sql) as copy a player
 * can act on. Anything unrecognised falls back to a plain retry line.
 */
export function groupErrorCopy(message: string | undefined, t: T, lang: string): string {
  const m = message ?? "";

  const due = m.match(/unpaid due: ([\d.]+) (\d{4}-\d{2})/);
  if (due) {
    const month = new Date(`${due[2]}-01T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      month: "long",
      timeZone: "UTC",
    });
    const amount = formatBirr(Number(due[1]));
    return t(`Pay your ${amount} for ${month} first.`, `መጀመሪያ የ${month} ${amount} ይክፈሉ።`);
  }

  const copy: [string, string, string][] = [
    ["group full", "This group is full.", "ይህ ቡድን ሞልቷል።"],
    ["already in a group", "You're already in a group. Leave it to join another.", "አስቀድመው በቡድን ውስጥ ነዎት። ሌላ ለመቀላቀል መጀመሪያ ይውጡ።"],
    ["owner must hand over first", "Hand the group to an admin before you leave.", "ከመውጣትዎ በፊት ቡድኑን ለአስተዳዳሪ ያስረክቡ።"],
    ["close the group instead", "The owner still has players. Close the group instead of removing them.", "ባለቤቱ አሁንም ተጫዋቾች አሏቸው። እነሱን ከማስወገድ ይልቅ ቡድኑን ይዝጉ።"],
    ["a rating keeps its player and match", "A saved review stays with its player and match.", "የተቀመጠ ግምገማ ከተጫዋቹና ከጨዋታው ጋር ይቆያል።"],
    ["owner deletes the group instead", "You're the last one here. Delete the group instead.", "እዚህ የቀሩት እርስዎ ብቻ ነዎት። በምትኩ ቡድኑን ይሰርዙ።"],
    ["title does not match", "Type the group's name exactly to delete it.", "ለመሰረዝ የቡድኑን ስም በትክክል ይጻፉ።"],
    ["group deleted", "This group has been closed down.", "ይህ ቡድን ተዘግቷል።"],
    ["not accepting applications", "This group isn't taking applications right now.", "ይህ ቡድን አሁን ማመልከቻ አይቀበልም።"],
    ["not friends", "You can only invite your friends.", "መጋበዝ የሚችሉት ጓደኞችዎን ብቻ ነው።"],
    ["already a member", "They're already in this group.", "አስቀድመው በዚህ ቡድን ውስጥ ናቸው።"],
    ["slot not available", "That slot was just taken. Pick another.", "ያ ሰዓት አሁን ተይዟል። ሌላ ይምረጡ።"],
    ["slot in the past", "That slot has already started.", "ያ ሰዓት አስቀድሞ ጀምሯል።"],
    ["match started", "This match has already started.", "ይህ ጨዋታ አስቀድሞ ጀምሯል።"],
    ["not a member", "You're not in this group.", "በዚህ ቡድን ውስጥ አይደሉም።"],
    ["a reason is required", "Give a reason. The player sees it.", "ምክንያት ይጻፉ። ተጫዋቹ ያየዋል።"],
    ["application already answered", "This application was already answered.", "ይህ ማመልከቻ አስቀድሞ ምላሽ አግኝቷል።"],
    ["invite already answered", "This invite was already answered.", "ይህ ግብዣ አስቀድሞ ምላሽ አግኝቷል።"],
    ["not allowed", "Only the owner or an admin can do that.", "ይህን ማድረግ የሚችሉት ባለቤቱ ወይም አስተዳዳሪ ብቻ ናቸው።"],
  ];
  for (const [key, en, am] of copy) if (m.includes(key)) return t(en, am);
  return t("That didn't go through. Try again.", "አልተሳካም። እንደገና ይሞክሩ።");
}
