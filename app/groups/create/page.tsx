"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/lib/auth";
import { getFields, getSlotsForField } from "@/lib/mock-data";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import type { PlayerPosition } from "@/types/database";

const POSITIONS: PlayerPosition[] = [
  "goalkeeper",
  "defender",
  "midfielder",
  "forward",
];

export default function CreateGroupPage() {
  const { user, loading } = useSession();
  const fields = useMemo(() => getFields(), []);

  const [fieldId, setFieldId] = useState(fields[0]?.id ?? "");
  const [slotId, setSlotId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [skill, setSkill] = useState("intermediate");
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [price, setPrice] = useState(120);
  const [positions, setPositions] = useState<PlayerPosition[]>([]);
  const [created, setCreated] = useState(false);

  const slots = useMemo(
    () => (fieldId ? getSlotsForField(fieldId).filter((s) => s.status === "available") : []),
    [fieldId],
  );

  function togglePosition(p: PlayerPosition) {
    setPositions((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  }

  if (created) {
    return (
      <div className="container max-w-lg py-20 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-pitch" />
        <h1 className="mt-4 text-2xl font-extrabold">Group created!</h1>
        <p className="mt-2 text-muted-foreground">
          Your session “{title || "New group"}” is live. Players can now find it
          on the groups page and apply to join.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild>
            <Link href="/groups">View all groups</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/player">Go to dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-2xl py-10">
      <Link
        href="/groups"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to groups
      </Link>

      <h1 className="text-3xl font-extrabold tracking-tight">
        Create a football group
      </h1>
      <p className="mt-2 text-muted-foreground">
        Set up a session on any field & slot, then review applicants who want to
        join.
      </p>

      {!loading && !user && (
        <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          You&apos;re not logged in — this demo will still let you create a group,
          but{" "}
          <Link href="/login" className="font-semibold underline">
            log in
          </Link>{" "}
          to save it to your dashboard.
        </div>
      )}

      <Card className="mt-6">
        <CardContent className="p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setCreated(true);
            }}
            className="space-y-5"
          >
            <div>
              <Label htmlFor="title">Group title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Tuesday Night 5s at Bole"
                required
              />
            </div>

            <div>
              <Label htmlFor="desc">Description</Label>
              <Textarea
                id="desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell players about the vibe, pace, and what you're looking for…"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="field">Field</Label>
                <Select
                  id="field"
                  value={fieldId}
                  onChange={(e) => {
                    setFieldId(e.target.value);
                    setSlotId("");
                  }}
                >
                  {fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} — {f.sub_city}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="slot">Time slot</Label>
                <Select
                  id="slot"
                  value={slotId}
                  onChange={(e) => setSlotId(e.target.value)}
                  required
                >
                  <option value="">Select a slot…</option>
                  {slots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatDate(s.date)} ·{" "}
                      {formatTimeRange(s.start_time, s.end_time)} ·{" "}
                      {formatBirr(s.price)}
                    </option>
                  ))}
                </Select>
                {slots.length === 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    No open slots for this field — pick another.
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="skill">Skill level</Label>
                <Select
                  id="skill"
                  value={skill}
                  onChange={(e) => setSkill(e.target.value)}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="mixed">Mixed</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="max">Max players</Label>
                <Input
                  id="max"
                  type="number"
                  min={2}
                  max={22}
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="price">Price / player</Label>
                <Input
                  id="price"
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <Label>Positions needed</Label>
              <div className="flex flex-wrap gap-2">
                {POSITIONS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePosition(p)}
                    className="focus:outline-none"
                  >
                    <Badge
                      variant={positions.includes(p) ? "navy" : "outline"}
                      className="cursor-pointer capitalize"
                    >
                      {p}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full">
              Create group
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
