"use client";

import type { Gender } from "@prisma/client";
import { Lock } from "lucide-react";
import Image from "next/image";
import { useState, useTransition } from "react";
import { saveLookAction } from "@/app/(app)/cabinet/avatar/actions";
import { Button } from "@/components/ui/button";
import { Strip } from "@/components/ui/strip";
import { useToast } from "@/components/ui/toast";
import { describeLook, findLook, LOOK_PEOPLE, lookRule, looksOf, type Look, type LookCode } from "@/lib/avatar/looks";
import { cn } from "@/lib/cn";

/** Закрытый образ можно рассмотреть: он показывает, ради чего стараться. Сохранить его нельзя. */
export function LookPicker({ worn, owned, gender: own, onSaved }: { worn: LookCode | null; owned: string[]; gender: Gender; onSaved: (look: LookCode) => void }) {
  const open = (look: Look) => owned.includes(look.item);
  const [gender, setGender] = useState(findLook(worn)?.gender ?? own);
  const [current, setCurrent] = useState(worn ?? looksOf(own)[0]!.code);
  const [saving, start] = useTransition();
  const toast = useToast();
  const look = findLook(current)!;

  /** Та же ступень у другого героя. */
  const turn = (next: Gender) => { setGender(next); setCurrent(looksOf(next).find((l) => l.item === look.item)!.code); };
  const save = () => start(async () => {
    const result = await saveLookAction({ look: current }).catch(() => null);
    if (!result?.ok) return toast({ tone: "error", text: result ? result.error.message : "Не сохранилось: нет связи. Образ на месте.", retry: result ? undefined : save });
    onSaved(current);
    toast({ tone: "ok", text: "Аватар сохранён" });
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-12">
      <div className="cut relative mx-auto aspect-[4/5] h-[min(37svh,30rem)] overflow-hidden bg-navy-deep lg:sticky lg:top-24 lg:h-auto lg:w-full lg:self-start">
        <Image key={look.code} src={look.asset} alt={describeLook(look)} fill priority sizes="(min-width: 1024px) 26rem, 20rem" className="object-cover" />
      </div>
      <div className="min-w-0">
        <div role="group" aria-label="Герой" className="flex gap-2">
          {LOOK_PEOPLE.map((p) => <button key={p.gender} type="button" aria-pressed={p.gender === gender} onClick={() => turn(p.gender)} className="min-h-11 border-2 border-line px-3.5 font-semibold aria-pressed:border-blue aria-pressed:bg-blue aria-pressed:text-white">{p.who}</button>)}
        </div>
        <fieldset className="mt-3 min-w-0">
          <legend className="sr-only">Готовый образ</legend>
          <Strip key={gender} className="snap-x scroll-px-5 gap-3 py-1.5 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
            {looksOf(gender).map((l) => <LookCard key={l.code} look={l} open={open(l)} chosen={l.code === current} worn={l.code === worn} onChoose={() => setCurrent(l.code)} />)}
          </Strip>
        </fieldset>
        {/* Условие стоит на месте кнопки: на телефоне всё, что ниже карточек, за краем экрана */}
        <div className="sticky above-tabs z-10 -mx-5 flex min-h-18 items-center bg-navy px-5 py-3 md:static md:mx-0 md:px-0">
          <p role="status" className="leading-snug text-muted">{open(look) ? "" : `${look.name}: закрыто. ${lookRule(look)}`}</p>
          {open(look) && <Button loading={saving} disabled={current === worn} onClick={save} className="flex-1 lg:flex-none">Сохранить образ</Button>}
        </div>
      </div>
    </div>
  );
}

function LookCard({ look, open, chosen, worn, onChoose }: { look: Look; open: boolean; chosen: boolean; worn: boolean; onChoose: () => void }) {
  const note = `${look.code}-note`;
  return (
    <label className={cn("relative flex w-32 shrink-0 cursor-pointer snap-start flex-col border-2 border-line p-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent lg:w-auto", chosen && "border-blue bg-navy-raised")}>
      <input type="radio" name="look" value={look.code} checked={chosen} onChange={onChoose} aria-describedby={note} className="sr-only" />
      <span className="relative block h-20 overflow-hidden bg-navy-deep lg:aspect-[4/5] lg:h-auto"><Image src={look.asset} alt="" fill sizes="160px" className={cn("object-cover object-top", !open && "opacity-70 grayscale")} /></span>
      <span className="mt-2 font-semibold leading-tight">{look.name}</span>
      <span id={note} className="mt-0.5 text-[0.8125rem] leading-snug text-muted">{open ? "Открыт" : <><Lock className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />{lookRule(look)}</>}</span>
      {worn && <span className="absolute right-0 top-0 bg-blue px-1.5 py-0.5 text-[0.8125rem] font-bold text-white">Надето</span>}
    </label>
  );
}
