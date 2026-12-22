import { today } from "@/lib/dates";

/** Дата рождения, при которой на указанный день ровно столько полных лет. */
export const birthFor = (age: number, on = today()) => new Date(Date.UTC(on.getUTCFullYear() - age, on.getUTCMonth(), on.getUTCDate() - 40));
