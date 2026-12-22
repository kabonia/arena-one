"use client";

import Link from "next/link";
import { useState } from "react";
import { preorderAction } from "@/app/(public)/merch/actions";
import { ActionForm, FormSelect, SubmitButton, useFormState } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Notice } from "@/components/ui/status";

function Sizes({ variants }: { variants: { id: string; size: string }[] }) {
  const error = useFormState().error?.fields?.variantId;
  return (
    <fieldset role="radiogroup" tabIndex={-1} aria-invalid={error ? true : undefined} aria-describedby={error ? "variantId-error" : undefined}>
      <legend className="mb-2 font-semibold">Размер</legend>
      <div className="flex flex-wrap gap-2">{variants.map((v) => <label key={v.id} className="grid min-h-12 min-w-14 cursor-pointer place-items-center border-2 border-line px-4 font-bold has-checked:border-blue has-checked:bg-blue has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue"><input type="radio" name="variantId" value={v.id} defaultChecked={variants.length === 1} className="sr-only" />{v.size}</label>)}</div>
      <FieldError id="variantId" error={error} />
    </fieldset>
  );
}
function LoginHint({ path }: { path: string }) {
  return useFormState().error?.code === "UNAUTHORIZED" ? <Button asChild variant="outline" size="full"><Link href={`/login?next=${encodeURIComponent(path)}`}>Войти</Link></Button> : null;
}

export function PreorderForm({ variants, path }: { variants: { id: string; size: string }[]; path: string }) {
  const [done, setDone] = useState(false);
  if (done) return <div className="space-y-4" role="status"><Notice tone="ok" title="Предзаказ принят">Организатор подтвердит его и напишет, как забрать. Платить сейчас не нужно.</Notice><Button variant="outline" onClick={() => setDone(false)}>Заказать ещё</Button></div>;
  return (
    <ActionForm action={preorderAction} onSuccess={() => setDone(true)} label="Предзаказ">
      <Sizes variants={variants} />
      <FormSelect name="quantity" label="Количество" options={["1", "2", "3", "4", "5"].map((n) => ({ value: n, label: n }))} className="max-w-32" />
      <SubmitButton size="full">Оформить предзаказ</SubmitButton>
      <LoginHint path={path} />
      <p className="text-muted">Без оплаты. Предзаказ доступен спортсменам с кабинетом.</p>
    </ActionForm>
  );
}
