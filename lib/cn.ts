import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// caps сам задаёт размер. display размера не задаёт и должен жить рядом с text-*
const merge = extendTailwindMerge({ extend: { classGroups: { "font-size": ["caps"] } } });
export const cn = (...inputs: ClassValue[]) => merge(clsx(inputs));
