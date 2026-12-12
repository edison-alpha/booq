"use client";

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type SortingState,
} from "@tanstack/react-table";
import { cn } from "@/lib/cn";
import { openOnClick } from "@/lib/row-nav";

/** Keeps column definitions typed per row without repeating the generic at every call. */
export const defineColumn = <T,>(def: ColumnDef<T>): ColumnDef<T> => def;

export type Props<T> = {
  data: T[];
  columns: ColumnDef<T>[];
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  /** Rows beyond this count are not rendered. */
  limit?: number;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
};

export const ariaSort = (s: false | "asc" | "desc") =>
  s === "asc" ? "ascending" : s === "desc" ? "descending" : "none";

/** Sortable table with the app's header and row styling. Clicks on controls inside a row do not trigger `onRowClick`. */
export function DataTable<T>({
  data,
  columns,
  sorting,
  onSortingChange,
  limit,
  onRowClick,
  rowClassName,
}: Props<T>) {
  const table = useReactTable({
    data,
    columns,
    state: { sorting: sorting ?? [] },
    onSortingChange,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const rows = table.getRowModel().rows.slice(0, limit);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-[13px]">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr
              key={hg.id}
              className="text-xs text-t3"
            >
              {hg.headers.map((h) => (
                <th
                  key={h.id}
                  className="whitespace-nowrap px-2 py-3 font-medium first:pl-5 last:pr-5 [&:last-child]:text-right"
                  aria-sort={ariaSort(h.column.getIsSorted())}
                >
                  {h.column.getCanSort() ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-t1"
                      onClick={h.column.getToggleSortingHandler()}
                    >
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      {{ asc: " ↑", desc: " ↓" }[h.column.getIsSorted() as string] ?? ""}
                    </button>
                  ) : (
                    flexRender(h.column.columnDef.header, h.getContext())
                  )}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              onClick={onRowClick && openOnClick(() => onRowClick(r.original))}
              className={cn(
                "border-t border-line transition-colors hover:bg-t1/[0.03]",
                onRowClick && "cursor-pointer",
                rowClassName?.(r.original),
              )}
            >
              {r.getVisibleCells().map((c) => (
                <td
                  key={c.id}
                  className="px-2 py-[19px] align-middle first:pl-5 last:pr-5"
                >
                  {flexRender(c.column.columnDef.cell, c.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
