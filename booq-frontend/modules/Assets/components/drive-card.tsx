import { C } from "@/lib/pipeline-meta";
import { Chip } from "@/components/badge/chip";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { Logo } from "@/components/icon/logo";

export function DriveCard({ connected, onToggle }: { connected: boolean; onToggle: () => void }) {
  return (
    <Card className="flex-row items-center gap-3">
      <Logo
        name="GoogleDrive"
        size={30}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-[13px]">
          {connected ? "Google Drive is connected" : "Google Drive is not connected"}
        </b>
        <span className="text-xs text-t3">
          {connected
            ? 'New footage from "Bia raw" lands here every hour.'
            : "Connect it to pull raw footage into this library."}
        </span>
      </div>
      {connected ? (
        <Chip color={C.green}>Connected</Chip>
      ) : (
        <Button
          size="sm"
          icon="plug"
          onClick={onToggle}
        >
          Connect
        </Button>
      )}
    </Card>
  );
}
