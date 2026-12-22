import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const Card = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("cut-card p-5", className)} {...props} />;
