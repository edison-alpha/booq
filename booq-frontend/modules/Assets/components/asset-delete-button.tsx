"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useDeleteAsset } from "@/lib/api/resources";
import { Button } from "@/components/button/button";

export function AssetDeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const remove = useDeleteAsset();
  return (
    <Button
      icon="trash"
      className="text-red"
      onClick={() =>
        remove.mutate(id, {
          onSuccess: () => {
            toast.success("Deleted.");
            router.push("/assets");
          },
          onError: (e) => toast.error(e.message),
        })
      }
    >
      Delete file
    </Button>
  );
}
