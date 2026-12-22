import Link from "next/link";
import type { ReactNode } from "react";
import { SectionTitle } from "@/components/brand/section-title";
import { ActionForm, SubmitButton, type FormAction } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/status";
import { count } from "@/lib/format";

type Props = { title: string; done: string; op: string; back: string; items: { id: string; text: ReactNode; note?: ReactNode }[]; action: FormAction; warning?: string; danger?: boolean };

export function BulkConfirm({ title, done, op, back, items, action, warning, danger }: Props) {
  if (!items.length) return <><h1 className="sr-only">Подтверждение</h1><EmptyState title="Никого не отметили" text="Вернитесь к списку и отметьте строки." action={<Button asChild><Link href={back}>К списку</Link></Button>} /></>;
  return (
    <div className="max-w-2xl">
      <SectionTitle as="h1" lead={`Действие коснётся: ${count(items.length, ["запись", "записи", "записей"])}.`}>{title}</SectionTitle>
      <ul className="mb-6 border-b border-line">{items.map((i) => <li key={i.id} className="border-t border-line py-3"><span className="font-semibold">{i.text}</span>{i.note && <span className="block text-muted">{i.note}</span>}</li>)}</ul>
      {warning && <Notice tone="warn" className="mb-6">{warning}</Notice>}
      <ActionForm action={action} success={done} label="Подтверждение">
        <input type="hidden" name="op" value={op} />{items.map((i) => <input key={i.id} type="hidden" name="ids" value={i.id} />)}
        <div className="flex flex-col gap-3 sm:flex-row"><SubmitButton variant={danger ? "danger" : "primary"}>{title}</SubmitButton><Button asChild variant="outline"><Link href={back}>Не менять</Link></Button></div>
      </ActionForm>
    </div>
  );
}
