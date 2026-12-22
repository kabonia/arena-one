import { formatMoney } from "@/lib/format";

/** lodgingPrice задан, когда участник платит за проживание отелю напрямую. */
export function Price({ price, lodgingPrice }: { price: number; lodgingPrice: number | null }) {
  return (
    <div>
      <p className="display text-5xl">{formatMoney(price)}</p>
      <p className="mt-1 text-muted">{lodgingPrice === null ? "за всё мероприятие" : `взнос Arena One, плюс проживание ${formatMoney(lodgingPrice)} отелю напрямую`}</p>
    </div>
  );
}
