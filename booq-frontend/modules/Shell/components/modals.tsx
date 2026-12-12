"use client";

import { useUi } from "@/lib/stores/ui-store";
import { UploadDialog } from "@/modules/Shell/components/upload-dialog";
import { ConnectDialog } from "@/modules/Shell/components/connect-dialog";
import { McpDialog } from "@/modules/Shell/components/mcp-dialog";
import { NewWorkspaceDialog } from "@/modules/Shell/components/new-workspace-dialog";
import { InviteDialog } from "@/modules/Shell/components/invite-dialog";

export function Modals() {
  const { modal, modalArg, closeModal } = useUi();
  return (
    <>
      <UploadDialog
        open={modal === "upload"}
        onClose={closeModal}
      />
      <ConnectDialog
        key={modalArg ?? "any"}
        open={modal === "connect"}
        platform={modalArg}
        onClose={closeModal}
      />
      <McpDialog
        open={modal === "mcp"}
        onClose={closeModal}
      />
      <NewWorkspaceDialog
        open={modal === "newworkspace"}
        onClose={closeModal}
      />
      <InviteDialog
        open={modal === "invite"}
        onClose={closeModal}
      />
    </>
  );
}
