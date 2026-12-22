import type { EventGender, EventType, AgeGroupCode, Gender, Rank } from "@prisma/client";
import type { Block, PageSlug } from "@/lib/content/schema";

export const DEMO_PASSWORD = "Tatami-Sochi-27";

export type SeedEvent = {
  slug: string; type: EventType; title: string; city: string; address: string; lat: number; lng: number; offset: number; days: number; price: number;
  capacity: number; level: string; ageGroup: AgeGroupCode | null; gender: EventGender; description: string; cover: string;
};
const CAMP_INCLUDED = ["Проживание", "Трёхразовое питание", "Тренеры на месте", "Трансфер", "Зал с татами", "Финальный турнир"];
export const includedFor = (type: EventType) =>
  type === "CAMP" ? CAMP_INCLUDED : type === "TOURNAMENT" ? ["Участие в схватках", "Взвешивание", "Награждение"] : ["Занятия на татами", "Разбор с тренером"];

/** offset: дней от сегодня до старта. Отрицательный: сбор уже идёт или прошёл. */
export const EVENTS: SeedEvent[] = [
  { slug: "osenniy-sbor-krasnaya-polyana", type: "CAMP", title: "Осенний сбор в горах", city: "Красная Поляна", address: "Спортивный зал в Красной Поляне, адрес уточняется", lat: 43.6793, lng: 40.2053, offset: -48, days: 10, price: 42000, capacity: 40, level: "Любой", ageGroup: null, gender: "ANY", cover: "/covers/mountains.webp", description: "Десять дней в горах: две тренировки в день, работа над базой и финальный турнир. Сбор завершён, результаты в кабинетах участников." },
  { slug: "zimniy-sbor-sochi", type: "CAMP", title: "Зимний сбор", city: "Сочи", address: "Зал дзюдо в центре Сочи, адрес уточняется", lat: 43.5855, lng: 39.7231, offset: -4, days: 10, price: 45000, capacity: 40, level: "Любой", ageGroup: null, gender: "ANY", cover: "/covers/tatami.webp", description: "Сбор уже идёт. Тачи-ваза и нэ-ваза через день, контроль прогресса и турнир в последний день." },
  { slug: "seminar-newaza-adler", type: "SEMINAR", title: "Семинар по нэ-ваза", city: "Адлер", address: "Спортивный комплекс в Адлере, адрес уточняется", lat: 43.4286, lng: 39.9239, offset: 32, days: 2, price: 6500, capacity: 30, level: "От 2 лет занятий", ageGroup: "U18", gender: "ANY", cover: "/covers/sea.webp", description: "Два дня партера: перевороты, удержания и выход на санкаку-дзимэ. Каждый приём разбираем и сразу закрепляем в рандори." },
  { slug: "vesenniy-kubok-sochi", type: "TOURNAMENT", title: "Весенний кубок", city: "Сочи", address: "Зал дзюдо в центре Сочи, адрес уточняется", lat: 43.5855, lng: 39.7231, offset: 88, days: 1, price: 2500, capacity: 96, level: "Любой", ageGroup: "U15", gender: "ANY", cover: "/covers/arena.webp", description: "Однодневный турнир для группы U15. Взвешивание утром, схватки по категориям, награждение вечером." },
  { slug: "attestaciya-adler", type: "CERTIFICATION", title: "Аттестация на кю", city: "Адлер", address: "Спортивный комплекс в Адлере, адрес уточняется", lat: 43.4286, lng: 39.9239, offset: 116, days: 1, price: 3500, capacity: 24, level: "С 6 по 1 кю", ageGroup: "U13", gender: "ANY", cover: "/covers/belt.webp", description: "Сдай на следующий пояс: базовая техника, учи-коми, наге-коми и терминология. Перед аттестацией разминка и консультация." },
  { slug: "letniy-sbor-krasnaya-polyana", type: "CAMP", title: "Летний сбор", city: "Красная Поляна", address: "Спортивный зал в Красной Поляне, адрес уточняется", lat: 43.6793, lng: 40.2053, offset: 182, days: 10, price: 48000, capacity: 48, level: "Любой", ageGroup: null, gender: "ANY", cover: "/covers/peak.webp", description: "Главный сбор года. Десять дней, две тренировки в день, восстановление, теория и финальный турнир. Приедешь одним, уедешь другим." },
];

export type SeedAthlete = { first: string; last: string; gender: Gender; group: AgeGroupCode; age: number; weight: number; rank: Rank; years: number; coach: number; city: string };
const a = (last: string, first: string, gender: Gender, group: AgeGroupCode, age: number, weight: number, rank: Rank, years: number, coach: number, city = "Сочи"): SeedAthlete =>
  ({ last, first, gender, group, age, weight, rank, years, coach, city });
/** Имена вымышленные. */
export const ATHLETES: SeedAthlete[] = [
  a("Орлов", "Тимур", "MALE", "U18", 16, 71.4, "II", 7, 0), a("Лебедев", "Арсен", "MALE", "U13", 11, 33.2, "NONE", 2, 0), a("Мельник", "Глеб", "MALE", "U13", 12, 41.5, "YOUTH_III", 3, 0, "Адлер"),
  a("Соколова", "Вера", "FEMALE", "U13", 11, 31.4, "NONE", 2, 0), a("Ким", "Алина", "FEMALE", "U13", 12, 39.6, "YOUTH_III", 4, 1, "Краснодар"), a("Гуров", "Марк", "MALE", "U13", 12, 53.8, "YOUTH_II", 4, 1),
  a("Асланов", "Руслан", "MALE", "U15", 13, 45.1, "YOUTH_II", 5, 1, "Майкоп"), a("Черных", "Павел", "MALE", "U15", 14, 58.9, "YOUTH_I", 6, 1), a("Данилов", "Егор", "MALE", "U15", 14, 65.2, "III", 6, 0, "Туапсе"),
  a("Мирзоева", "Лейла", "FEMALE", "U15", 13, 43.3, "YOUTH_II", 4, 0), a("Белова", "Софья", "FEMALE", "U15", 14, 51.7, "YOUTH_I", 6, 1, "Адлер"), a("Титова", "Дарья", "FEMALE", "U15", 14, 62.1, "III", 7, 1),
  a("Хачатрян", "Давид", "MALE", "U18", 15, 59.3, "III", 7, 0), a("Зуев", "Никита", "MALE", "U18", 17, 80.2, "I", 9, 1, "Краснодар"), a("Попов", "Артём", "MALE", "U18", 17, 94.5, "KMS", 10, 0),
  a("Романова", "Ева", "FEMALE", "U18", 15, 47.4, "II", 7, 1), a("Гаспарян", "Мария", "FEMALE", "U18", 16, 56.2, "I", 8, 0), a("Фомина", "Ксения", "FEMALE", "U18", 17, 69.1, "KMS", 9, 1, "Майкоп"),
];

/** Имена вымышленные. */
export const COACHES = [
  { first: "Андрей", last: "Воронов", bio: "Тренирует юниоров. Сильная сторона: тачи-ваза и работа на захвате.", disciplines: ["Тачи-ваза", "ОФП"], cities: ["Сочи", "Адлер"] },
  { first: "Марина", last: "Савина", bio: "Ставит технику с нуля. Ведёт младшие группы и аттестации.", disciplines: ["Нэ-ваза", "Аттестация"], cities: ["Сочи"] },
  { first: "Заур", last: "Бекоев", bio: "Готовит к турнирам: тактика, рандори, разбор схваток.", disciplines: ["Рандори", "Тактика"], cities: ["Красная Поляна"] },
  { first: "Олег", last: "Панин", bio: "Отвечает за физподготовку и восстановление на сборах.", disciplines: ["ОФП", "Восстановление"], cities: ["Сочи", "Красная Поляна"] },
];

export const PAGES: Record<PageSlug, { title: string; blocks: Block[] }> = {
  home: {
    title: "Часть прибыли на развитие дзюдо",
    blocks: [
      { type: "figures", title: "Куда идут деньги", sample: true, body: "Arena One зарабатывает на сборах, турнирах и мерче. Часть прибыли мы возвращаем в дзюдо и показываем, на что именно.", items: [{ value: "20 %", label: "прибыли на развитие дзюдо" }, { value: "12", label: "мест на сборах для ребят без бюджета" }, { value: "3", label: "зала получили новые татами" }] },
      { type: "figures", title: "Медали", sample: true, items: [{ value: "37", label: "медалей у наших спортсменов" }] },
      { type: "list", title: "На что тратим", items: ["Оплачиваем сборы и поездки талантливым ребятам", "Покупаем татами и экипировку в залы", "Проводим открытые тренировки и семинары"] },
    ],
  },
  about: {
    title: "Об организации",
    blocks: [
      { type: "text", title: "Кто мы", body: "Arena One основали действующие и бывшие дзюдоисты из Сочи. Мы сами прошли сборы, взвешивания и турниры, поэтому строим их так, как хотели бы для себя." },
      { type: "text", title: "Как мы работаем", body: "Мы коммерческая организация. Сами зарабатываем на сборах, турнирах и мерче, не ждём финансирования и часть прибыли направляем на развитие дзюдо и поддержку молодых атлетов." },
      { type: "list", title: "Наши ценности", items: ["Фокус: одна цель на тренировку", "Дисциплина: режим одинаковый для всех", "Уважение: к сопернику, тренеру и татами", "Честность: прогресс показываем цифрами"] },
      { type: "list", title: "Что входит в сбор", items: ["Проживание рядом с залом", "Трёхразовое сбалансированное питание", "Квалифицированные тренеры на месте", "Трансфер", "Зал с татами и всей инфраструктурой", "Финальный турнир с подведением итогов"] },
    ],
  },
  goals: {
    title: "Цели и задачи",
    blocks: [
      { type: "list", title: "Цели", items: ["Развивать дзюдо в Сочи и на юге России", "Дать молодым атлетам условия для роста", "Построить организацию, которая сама обеспечивает своё развитие"] },
      { type: "list", title: "Задачи", items: ["Проводить сборы, турниры, семинары и аттестации", "Собирать сильную команду тренеров", "Вести учёт прогресса каждого спортсмена", "Поддерживать ребят, которым не хватает средств на сборы", "Выпускать экипировку и мерч"] },
      { type: "list", title: "Принципы", items: ["Здоровье спортсмена важнее результата", "Открыто говорим, на что идут деньги", "Одни правила для всех"] },
    ],
  },
};

export const MERCH = [
  { slug: "shorty-trenirovochnye", title: "Шорты тренировочные", description: "Лёгкая ткань, свободный крой. Не сковывают в кроссе и на ОФП.", price: 2900, image: "/merch/shorts.webp", sizes: ["140", "152", "164", "S", "M", "L", "XL"] },
  { slug: "futbolka-trenirovochnaya", title: "Футболка тренировочная", description: "Быстро сохнет, держит форму после стирок. Знак на груди.", price: 2400, image: "/merch/tee.webp", sizes: ["140", "152", "164", "S", "M", "L", "XL"] },
  { slug: "polotence", title: "Полотенце", description: "Компактное, впитывает быстро. В сумку и на татами.", price: 1500, image: "/merch/towel.webp", sizes: ["50×100", "70×140"] },
  { slug: "sumka-sportivnaya", title: "Сумка спортивная", description: "Влезает дзюдоги, форма и обувь. Отдельный карман для мокрого.", price: 4900, image: "/merch/bag.webp", sizes: ["45 л"] },
];
