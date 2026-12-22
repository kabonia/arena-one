import { deleteProductAction, saveProductAction } from "@/app/(app)/admin/actions";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm, FormCheck, FormInput, FormSelect, FormTextarea, SubmitButton } from "@/components/forms/action-form";

type Product = { id: string; title: string; description: string; price: number; image: string; published: boolean; variants: { size: string }[] };

export function ProductForm({ product: p, images }: { product?: Product; images: { value: string; label: string }[] }) {
  const key = p?.id ?? "new";
  return (
    <div className="space-y-4 pb-6">
      <ActionForm action={saveProductAction.bind(null, p?.id ?? null)} success="Товар сохранён" resetOnSuccess={!p} label={p ? `Товар: ${p.title}` : "Новый товар"}>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormInput id={`${key}-title`} name="title" label="Название" defaultValue={p?.title} /><FormInput id={`${key}-price`} name="price" type="number" inputMode="numeric" min={1} label="Цена, ₽" defaultValue={p?.price} />
          <FormInput id={`${key}-sizes`} name="sizes" label="Размеры" hint="Через запятую: S, M, L" defaultValue={p?.variants.map((v) => v.size).join(", ")} /><FormSelect id={`${key}-image`} name="image" label="Картинка" options={images} defaultValue={images.find((i) => p?.image.includes(i.value))?.value} />
        </div>
        <FormTextarea id={`${key}-text`} name="description" label="Описание" rows={3} defaultValue={p?.description} />
        <FormCheck id={`${key}-on`} name="published" label="Показывать на витрине" defaultChecked={p?.published ?? true} />
        <SubmitButton>{p ? "Сохранить товар" : "Добавить товар"}</SubmitButton>
      </ActionForm>
      {p && <ActionButton danger action={deleteProductAction.bind(null, p.id)} success="Товар удалён" confirm="Удалить товар насовсем?">Удалить товар</ActionButton>}
    </div>
  );
}
