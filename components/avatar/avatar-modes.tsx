"use client";

import type { Gender } from "@prisma/client";
import { useState } from "react";
import { AvatarEditor } from "@/components/avatar/avatar-editor";
import { LookPicker } from "@/components/avatar/look-picker";
import type { Avatar, LookCode } from "@/lib/avatar/looks";

const MODES = [{ code: "looks", name: "Готовые образы" }, { code: "builder", name: "Конструктор" }] as const;

/** Обе части остаются на странице: несохранённая сборка не пропадает, пока спортсмен смотрит готовые образы. */
export function AvatarModes({ avatar, owned, layers, gender }: { avatar: Avatar; owned: string[]; layers: Record<string, string>; gender: Gender }) {
  const [mode, setMode] = useState<(typeof MODES)[number]["code"]>(avatar.look ? "looks" : "builder");
  const [look, setLook] = useState<LookCode | null>(avatar.look);
  return (
    <>
      <h1 className="sr-only">Аватар</h1>
      <div role="group" aria-label="Вид аватара" className="mb-4 grid grid-cols-2 border-2 border-line lg:max-w-[26rem]">
        {MODES.map((m) => <button key={m.code} type="button" aria-pressed={m.code === mode} onClick={() => setMode(m.code)} className="min-h-11 px-2 font-bold aria-pressed:bg-blue aria-pressed:text-white">{m.name}</button>)}
      </div>
      <div hidden={mode !== "looks"}><LookPicker worn={look} owned={owned} gender={gender} onSaved={setLook} /></div>
      <div hidden={mode !== "builder"}><AvatarEditor saved={avatar.loadout} worn={!look} owned={owned} layers={layers} onSaved={() => setLook(null)} /></div>
    </>
  );
}
