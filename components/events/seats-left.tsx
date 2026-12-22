import { Status } from "@/components/ui/status";
import { count } from "@/lib/format";

export const SeatsLeft = ({ free }: { free: number }) =>
  free === 0 ? <Status tone="warn">Лист ожидания</Status> : <Status tone={free <= 5 ? "warn" : "ok"}>{count(free, ["место", "места", "мест"])}</Status>;
