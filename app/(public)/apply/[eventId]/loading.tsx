export default function Loading() {
  return (
    <>
      <div className="on-dark bg-navy"><div className="shell py-8"><p className="caps text-muted">Заявка</p><div className="skeleton mt-2 h-12 w-2/3 max-w-md md:h-14" /><div className="skeleton mt-3 h-6 w-4/5 max-w-lg" /></div></div>
      <div role="status" className="shell py-8">
        <span className="sr-only">Загружаем форму</span>
        <div className="mx-auto max-w-2xl space-y-6"><div className="skeleton h-20" />{["a", "b", "c"].map((k) => <div key={k} className="skeleton h-12" />)}</div>
      </div>
    </>
  );
}
