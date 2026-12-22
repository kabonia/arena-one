import type { Metadata } from "next";
import { AvatarEditor } from "@/components/avatar/avatar-editor";
import { getLoadout, getOwnedItems } from "@/lib/athletes/queries";
import { requirePage } from "@/lib/auth/guards";
import { loadLayers } from "@/lib/avatar/render";

export const metadata: Metadata = { title: "Аватар" };

export default async function AvatarPage() {
  const actor = await requirePage("/cabinet/avatar", "ATHLETE");
  const [loadout, owned] = await Promise.all([getLoadout(actor.id), getOwnedItems(actor.id)]);
  const layers = await loadLayers(loadout);
  return <AvatarEditor saved={loadout} owned={owned} layers={layers} />;
}
