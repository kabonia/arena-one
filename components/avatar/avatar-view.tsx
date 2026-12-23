import Image from "next/image";
import { describeLoadout } from "@/lib/avatar/compose";
import { describeLook, findLook, type Avatar } from "@/lib/avatar/looks";
import { avatarSvg } from "@/lib/avatar/render";
import { cn } from "@/lib/cn";

/** Серверная сборка: содержимое только из наших файлов public/av. */
export async function AvatarView({ avatar, sizes, className }: { avatar: Avatar; sizes: string; className?: string }) {
  const look = findLook(avatar.look);
  if (look) return <div className={cn("relative aspect-[4/5] overflow-hidden", className)}><Image src={look.asset} alt={describeLook(look)} fill priority sizes={sizes} className="object-cover" /></div>;
  const html = await avatarSvg(avatar.loadout);
  return <div role="img" aria-label={describeLoadout(avatar.loadout)} className={cn("av-live aspect-[4/5] overflow-hidden [&>svg]:block [&>svg]:size-full", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
