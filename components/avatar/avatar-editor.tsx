"use client";

import { domAnimation, LazyMotion, m, MotionConfig } from "framer-motion";
import { Ban, Lock } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { saveAvatarAction } from "@/app/(app)/cabinet/avatar/actions";
import { Button } from "@/components/ui/button";
import { Strip } from "@/components/ui/strip";
import { useToast } from "@/components/ui/toast";
import { itemsOf, RARITY_LABELS, SLOT_LABELS, SLOTS, type CatalogItem, type Loadout, type Slot } from "@/lib/avatar/catalog";
import { composeSvg, describeLoadout, innerSvg, legendaryCount, MAX_LEGENDARY } from "@/lib/avatar/compose";
import { cn } from "@/lib/cn";
import { describeRule } from "@/lib/gamification/rules";

/** Порядок для человека: сначала тело, потом экипировка, потом свет и фон. */
const ORDER: Slot[] = ["chassis", "tissue", "gi", "belt", "exo", "ocular", "aura", "backdrop"];
/** Кадр миниатюры: предмет должен читаться, даже если на теле он мелкий. */
const CROP: Record<Slot, string> = {
  chassis: "76 0 360 640", tissue: "76 0 360 640", gi: "86 130 340 460", belt: "166 290 180 160", exo: "80 110 352 530", ocular: "146 20 220 170", aura: "0 0 512 640", backdrop: "0 0 512 640",
};
type Layers = Record<string, string>;

/** worn: на спортсмене сейчас сборка, а не готовый образ. Если образ, сборку можно вернуть и без правок. */
export function AvatarEditor({ saved, worn, owned, layers: initial, onSaved }: { saved: Loadout; worn: boolean; owned: string[]; layers: Layers; onSaved: () => void }) {
  const [current, setCurrent] = useState(saved);
  const [stored, setStored] = useState(saved);
  const [slot, setSlot] = useState<Slot>("chassis");
  const [layers, setLayers] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, start] = useTransition();
  const toast = useToast();
  const mine = new Set(owned);
  const items = itemsOf(slot);
  const ready = items.every((i) => layers[i.code] !== undefined);
  const dirty = SLOTS.some((s) => current[s] !== stored[s]);

  /** Рисунки слота приезжают, только когда его открыли. */
  useEffect(() => {
    if (ready) return;
    const abort = new AbortController();
    Promise.all(itemsOf(slot).map(async (i) => {
      const response = await fetch(i.asset, { signal: abort.signal });
      if (!response.ok) throw new Error(`Нет файла ${i.asset}`);
      return [i.code, innerSvg(await response.text())] as const;
    })).then((list) => { setFailed(false); setLayers((old) => ({ ...old, ...Object.fromEntries(list) })); }).catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => abort.abort();
  }, [slot, ready, failed]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const choose = (item: CatalogItem) => {
    if (!mine.has(item.code)) return setMessage(`${item.name}: закрыто. ${describeRule(item.unlockRule)}`);
    const next = { ...current, [slot]: item.code };
    if (legendaryCount(next) > MAX_LEGENDARY) return setMessage(`Больше ${MAX_LEGENDARY} легендарных сразу надеть нельзя. Сними одну и попробуй снова.`);
    setCurrent(next);
    setMessage(`Надето: ${item.name}`);
  };
  const save = () => start(async () => {
    const result = await saveAvatarAction(current).catch(() => null);
    if (!result?.ok) return toast({ tone: "error", text: result ? result.error.message : "Не сохранилось: нет связи. Образ на месте.", retry: result ? undefined : save });
    setStored(current);
    onSaved();
    toast({ tone: "ok", text: "Аватар сохранён" });
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-12">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <LazyMotion features={domAnimation} strict>
          <MotionConfig reducedMotion="user">
            <m.div key={Object.values(current).join()} initial={{ scale: 0.985 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 24 }} role="img" aria-label={describeLoadout(current)}
              className="av-live cut mx-auto aspect-[4/5] h-[min(37svh,30rem)] overflow-hidden bg-navy-deep lg:h-auto lg:w-full [&>svg]:block [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: composeSvg(current, layers) }} />
          </MotionConfig>
        </LazyMotion>
      </div>

      <div className="min-w-0">
        <Strip role="group" aria-label="Часть образа" className="lg:mx-0 lg:flex-wrap lg:px-0">
          {ORDER.map((s) => <button key={s} type="button" aria-pressed={s === slot} onClick={() => { setSlot(s); setMessage(""); setFailed(false); }} className="min-h-11 shrink-0 border-2 border-line px-3.5 font-semibold aria-pressed:border-blue aria-pressed:bg-blue aria-pressed:text-white">{SLOT_LABELS[s]}</button>)}
        </Strip>
        <fieldset className="mt-3 min-w-0">
          <legend className="sr-only">{SLOT_LABELS[slot]}</legend>
          {failed ? <div className="flex min-h-48 flex-col items-start justify-center gap-3"><p>Предметы не загрузились: нет связи.</p><Button variant="outline" onClick={() => setFailed(false)}>Загрузить ещё раз</Button></div> : (
            <Strip key={slot} className="snap-x scroll-px-5 gap-3 py-1.5 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
              {items.map((item) => <Item key={item.code} item={item} art={layers[item.code]} open={mine.has(item.code)} chosen={current[slot] === item.code} onChoose={() => choose(item)} />)}
            </Strip>
          )}
        </fieldset>
        <p role="status" className="min-h-10 pt-2 leading-snug text-muted">{message}</p>
        <div className="sticky above-tabs z-10 -mx-5 flex gap-3 bg-navy px-5 py-3 md:static md:mx-0 md:px-0">
          <Button loading={saving} disabled={!dirty && worn} onClick={save} className="flex-1 lg:flex-none">Сохранить аватар</Button>
          <Button variant="outline" disabled={!dirty || saving} onClick={() => { setCurrent(stored); setMessage("Вернули сохранённый образ"); }}>Отменить</Button>
        </div>
      </div>
    </div>
  );
}

function Item({ item, art, open, chosen, onChoose }: { item: CatalogItem; art?: string; open: boolean; chosen: boolean; onChoose: () => void }) {
  const note = `${item.code}-note`;
  return (
    <label className={cn("relative flex w-32 shrink-0 cursor-pointer snap-start flex-col border-2 border-line p-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent lg:w-auto", chosen && "border-blue bg-navy-raised")}>
      {/* Закрытый предмет остаётся в фокусе и называет условие, поэтому не disabled */}
      <input type="radio" name={item.slot} value={item.code} checked={chosen} onChange={onChoose} aria-disabled={!open || undefined} aria-describedby={note} className="sr-only" />
      <span className={cn("block h-20 bg-navy-deep", !open && "av-locked")} aria-hidden>
        {art === undefined ? <span className="block size-full animate-pulse bg-navy-raised" /> : art ? <span className="block size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: `<svg viewBox="${CROP[item.slot]}">${art}</svg>` }} /> : <Ban className="m-auto size-full p-8 text-muted" />}
      </span>
      <span className="mt-2 font-semibold leading-tight">{item.name}</span>
      <span id={note} className="mt-0.5 text-[0.8125rem] leading-snug text-muted">{open ? RARITY_LABELS[item.rarity] : <><Lock className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />{describeRule(item.unlockRule)}</>}</span>
      {chosen && <span className="absolute right-0 top-0 bg-blue px-1.5 py-0.5 text-[0.8125rem] font-bold text-white" aria-hidden>Надето</span>}
    </label>
  );
}
