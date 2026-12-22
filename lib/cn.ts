import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({ extend: { classGroups: { "font-size": ["display", "caps"] } } });
export const cn = (...inputs: ClassValue[]) => merge(clsx(inputs));
