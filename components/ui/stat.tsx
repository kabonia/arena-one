import type { ReactNode } from "react";

export const Stat = ({ value, label }: { value: ReactNode; label: string }) => (
  <div className="flex flex-col-reverse justify-end border-t-2 border-blue pt-3">
    <dt className="leading-snug text-muted">{label}</dt>
    <dd className="display text-5xl">{value}</dd>
  </div>
);
