/** Каркас страницы, пока сервер её собирает: заголовок, показатели, список. */
export function PageSkeleton() {
  return (
    <div role="status" className="space-y-10">
      <span className="sr-only">Загружаем</span>
      <div className="skeleton h-14 w-3/5 max-w-sm" />
      <div className="grid grid-cols-2 gap-5 md:grid-cols-4">{["a", "b", "c", "d"].map((k) => <div key={k} className="skeleton h-20" />)}</div>
      <div className="space-y-4">{["a", "b", "c"].map((k) => <div key={k} className="skeleton h-24" />)}</div>
    </div>
  );
}
