import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";
import type { IconName } from "@/lib/icons";

export const button = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition active:scale-[0.97]",
  {
    variants: {
      variant: {
        primary: "bg-blue text-white hover:bg-blue2",
        ghost: "bg-s2 text-t1 hover:bg-s3",
        quiet: "text-t1 hover:bg-s2",
        danger: "bg-red/15 text-red hover:bg-red/25",
      },
      size: { md: "h-10 px-[18px] text-sm", sm: "h-8 px-3.5 text-[13px]" },
    },
    defaultVariants: { variant: "ghost", size: "md" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof button> & { icon?: IconName };

export function Button({ variant, size, icon, className, children, ...rest }: ButtonProps) {
  return (
    <button
      className={cn(button({ variant, size }), className)}
      {...rest}
    >
      {icon && (
        <Icon
          name={icon}
          size={size === "sm" ? 15 : 16}
        />
      )}
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  tone = "solid",
  small,
  className,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  icon: IconName;
  label: string;
  tone?: "solid" | "plain" | "primary";
  small?: boolean;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full transition active:scale-95",
        small ? "size-[30px]" : "size-9",
        tone === "solid" && "bg-s2 text-t1 hover:bg-s3",
        tone === "plain" && "text-t2 hover:bg-s2 hover:text-t1",
        tone === "primary" && "bg-blue text-white hover:bg-blue2",
        className,
      )}
      {...rest}
    >
      <Icon
        name={icon}
        size={small ? 16 : 18}
      />
    </button>
  );
}

/** Low-emphasis inline action: "Show less", "Change", "3 more". */
export function TextButton({
  className,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        "rounded-lg px-2 py-1.5 text-[13px] font-medium text-t2 outline-none hover:bg-s3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2",
        className,
      )}
      {...rest}
    />
  );
}

/** Dashed "add" slot at the end of a list or column. */
export function AddButton({
  icon = "plus",
  className,
  type = "button",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconName }) {
  return (
    <button
      type={type}
      className={cn(
        "flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-s4 text-[13px] text-t3 outline-none hover:border-t3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2",
        className,
      )}
      {...rest}
    >
      <Icon
        name={icon}
        size={14}
      />
      {children}
    </button>
  );
}
