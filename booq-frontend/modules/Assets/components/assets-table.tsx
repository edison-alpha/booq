"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Asset } from "@/lib/api/types";
import { Chip } from "@/components/badge/chip";
import { Checkbox } from "@/components/checkbox/checkbox";
import { KIND_COLOR } from "@/modules/Assets/utils/constant";

type Props = { assets: Asset[]; selected: string[]; onToggle: (id: string) => void };

export function AssetsTable({ assets, selected, onToggle }: Props) {
  const router = useRouter();
  return (
    <div className="overflow-x-auto rounded-card bg-s1">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-xs text-t3">
            <th className="w-10 px-4 py-3" />
            <th className="px-2 py-3 font-medium">Name</th>
            <th className="px-2 py-3 font-medium">Type</th>
            <th className="px-2 py-3 font-medium max-md:hidden">Folder</th>
            <th className="px-2 py-3 text-right font-medium">Size</th>
            <th className="px-4 py-3 font-medium max-lg:hidden">Used in</th>
          </tr>
        </thead>
        <tbody>
          {assets.map((a) => (
            <tr
              key={a.id}
              onClick={() => router.push(`/assets/${a.id}`)}
              className="cursor-pointer border-t border-white/5 hover:bg-s2/50"
            >
              <td
                className="px-4 py-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                <Checkbox
                  label={`Select ${a.name}`}
                  checked={selected.includes(a.id)}
                  onChange={() => onToggle(a.id)}
                />
              </td>
              <td className="px-2 py-2.5">
                <Link
                  href={`/assets/${a.id}`}
                  className="font-medium hover:underline"
                >
                  {a.name}
                </Link>
              </td>
              <td className="px-2 py-2.5">
                <Chip color={KIND_COLOR[a.kind]}>{a.kind}</Chip>
              </td>
              <td className="px-2 py-2.5 max-md:hidden">{a.folder}</td>
              <td className="px-2 py-2.5 text-right">{a.size}</td>
              <td className="px-4 py-2.5 text-t3 max-lg:hidden">{a.meta}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
