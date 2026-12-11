import type { ColumnDef } from "@tanstack/react-table";

export { flexRender, getCoreRowModel, getSortedRowModel, useReactTable } from "@tanstack/react-table";
export type { SortingState } from "@tanstack/react-table";

/** Keeps column definitions typed per row without repeating the generic at every call. */
export const createColumnDef = <T>(def: ColumnDef<T>): ColumnDef<T> => def;
