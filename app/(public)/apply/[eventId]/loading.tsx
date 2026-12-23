export default function Loading() {
  return (
    <div role="status" className="mx-auto max-w-2xl space-y-6">
      <span className="sr-only">Загружаем форму</span>
      <div className="skeleton h-20" />
      {["a", "b", "c"].map((k) => <div key={k} className="skeleton h-12" />)}
    </div>
  );
}
