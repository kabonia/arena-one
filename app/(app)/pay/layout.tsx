import type { ReactNode } from "react";
import { PersonalShell } from "@/components/cabinet/personal-shell";

export default function PayLayout({ children }: { children: ReactNode }) {
  return <PersonalShell>{children}</PersonalShell>;
}
