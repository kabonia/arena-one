import Link from "next/link";
import { Mark } from "@/components/brand/mark";
import { Wordmark } from "@/components/brand/wordmark";

const LINKS = [["/about", "Об организации"], ["/goals", "Цели и задачи"], ["/events", "Календарь"], ["/merch", "Мерч"], ["/login", "Войти"]] as const;

export function Footer() {
  return (
    <footer className="on-dark border-t-[3px] border-blue bg-navy pb-24 md:pb-0">
      <div className="shell grid gap-10 py-12 md:grid-cols-[1fr_auto]">
        <div className="space-y-5">
          <Mark className="h-12" /><Wordmark className="h-3.5" />
          <p className="max-w-[46ch] text-muted">Коммерческая организация дзюдоистов из Сочи. Зарабатываем на сборах и турнирах, часть прибыли направляем на развитие дзюдо.</p>
        </div>
        <nav aria-label="Навигация в подвале"><ul className="grid grid-cols-2 gap-x-8 md:grid-cols-1">
          {LINKS.map(([href, label]) => <li key={href}><Link href={href} className="flex min-h-11 items-center font-semibold hover:text-accent">{label}</Link></li>)}
          <li><a href="https://www.instagram.com/arena_one_sochi/" rel="noreferrer" target="_blank" className="flex min-h-11 items-center font-semibold hover:text-accent">Соцсети</a></li>
        </ul></nav>
      </div>
      <div className="border-t border-line"><p lang="en" className="shell caps flex flex-wrap gap-x-5 gap-y-1 py-5 text-muted"><span>Focus. Discipline. Victory.</span><span className="text-accent" aria-hidden>/</span><span>One team. One standard.</span></p></div>
    </footer>
  );
}
