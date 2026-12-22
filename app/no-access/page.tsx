import Link from "next/link";
import { FullScreen } from "@/components/layout/full-screen";
import { Button } from "@/components/ui/button";

export default function NoAccessPage() {
  return <FullScreen code="403" title="Сюда нельзя" text="Этот раздел открыт для другой роли."><Button asChild><Link href="/me">Открыть свой кабинет</Link></Button></FullScreen>;
}
