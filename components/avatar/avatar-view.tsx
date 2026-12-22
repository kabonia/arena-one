import type { Loadout } from "@/lib/avatar/catalog";
import { describeLoadout } from "@/lib/avatar/compose";
import { avatarSvg } from "@/lib/avatar/render";
import { cn } from "@/lib/cn";

/** Серверная сборка: содержимое только из наших файлов public/av. */
export async function AvatarView({ loadout, className }: { loadout: Loadout; className?: string }) {
  const html = await avatarSvg(loadout);
  return <div role="img" aria-label={describeLoadout(loadout)} className={cn("av-live aspect-[4/5] overflow-hidden [&>svg]:block [&>svg]:size-full", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
