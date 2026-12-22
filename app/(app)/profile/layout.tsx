import type { ReactNode } from "react";
import { PersonalShell } from "@/components/cabinet/personal-shell";

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return <PersonalShell>{children}</PersonalShell>;
}
