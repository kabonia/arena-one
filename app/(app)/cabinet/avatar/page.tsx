import type { Metadata } from "next";
import { AvatarModes } from "@/components/avatar/avatar-modes";
import { getAthleteGender, getAvatar, getOwnedItems } from "@/lib/athletes/queries";
import { requirePage } from "@/lib/auth/guards";
import { loadLayers } from "@/lib/avatar/render";

export const metadata: Metadata = { title: "Аватар" };

export default async function AvatarPage() {
  const actor = await requirePage("/cabinet/avatar", "ATHLETE");
  const [avatar, owned, gender] = await Promise.all([getAvatar(actor.id), getOwnedItems(actor.id), getAthleteGender(actor.id)]);
  const layers = await loadLayers(avatar.loadout);
  return <AvatarModes avatar={avatar} owned={owned} layers={layers} gender={gender} />;
}
