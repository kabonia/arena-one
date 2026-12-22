import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex min-h-12 items-center justify-center gap-2 px-6 text-center text-base font-bold leading-tight transition-colors duration-150 disabled:pointer-events-none aria-disabled:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "cut-sm bg-blue text-white hover:bg-blue-press focus-visible:-outline-offset-4 focus-visible:outline-white! disabled:bg-disabled disabled:text-disabled-fg",
        outline: "border-2 border-current bg-transparent text-fg hover:border-blue hover:text-accent disabled:text-disabled-fg",
        ghost: "px-3 text-accent underline-offset-4 hover:underline disabled:text-disabled-fg",
        danger: "border-2 border-error bg-transparent text-error hover:bg-error-wash disabled:border-disabled disabled:text-disabled-fg",
      },
      size: { md: "", sm: "min-h-11 px-4 text-[0.9375rem]", full: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Props = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, children, disabled, type, ...props }: Props) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) return <Slot className={classes} {...props}>{children}</Slot>;
  return (
    <button type={type ?? "button"} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
