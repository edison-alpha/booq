import { Button } from "@/components/button/button";
import { IconTile } from "@/components/card/icon-tile";

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-red/40 p-8 text-center text-sm text-t2"
    >
      <IconTile
        icon="warning"
        size={44}
        className="text-red"
      />
      <b className="text-base text-t1">Could not load data</b>
      <span className="max-w-sm">{message}</span>
      <Button
        icon="refresh"
        onClick={onRetry}
      >
        Try again
      </Button>
    </div>
  );
}
