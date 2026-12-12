"use client";

export function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-2 px-2.5 text-sm font-bold">
        {title}
        {count !== undefined && <span className="font-normal text-t3">{count}</span>}
      </h3>
      {children}
    </section>
  );
}
