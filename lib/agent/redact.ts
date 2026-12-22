const plain = (s: string) => s.toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
/** Падежные окончания: «Артёма», «Орловой», «Достоевскому». */
const ENDING = /^[аеийоуыьэюя]{0,3}(?:[мхг][аеиоуыюя]{0,2})?$/;

const stemsOf = (name: string) => {
  const stem = name.replace(/[аеийоуыьэюя]+$/, "");
  // Беглая гласная: Павел → Павла, Лев → Льва
  return [stem, stem.replace(/ел$/, "л"), stem.replace(/^лев$/, "льв")].filter((s) => s.length > 1);
};

/** Убирает имена из анкеты в любом падеже: ФИО в модель не уходят. Уменьшительные формы не распознаёт. */
export function redactNames(text: string, names: (string | null)[]): string {
  const known = [...new Set(names.flatMap((n) => plain(n ?? "").split(/[\s-]+/)).filter(Boolean))].map((name) => ({ name, stems: stemsOf(name) }));
  return text.replace(/\p{L}+/gu, (word) => {
    const w = plain(word);
    // «Ли», «Юн»: короткие фамилии совпадают с обычными словами, поэтому ждём заглавную букву
    const lower = word[0] === w[0];
    const hit = known.some(({ name, stems }) => (w === name || stems.some((s) => w.startsWith(s) && ENDING.test(w.slice(s.length)))) && !(lower && w.length < 3));
    return hit ? "[имя]" : word;
  });
}
