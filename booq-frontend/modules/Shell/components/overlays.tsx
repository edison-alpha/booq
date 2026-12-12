"use client";

import { useEffect } from "react";
import { useUi } from "@/lib/stores/ui-store";
import { NewShortDialog } from "@/modules/Pipeline/components/new-short-dialog";
import { Modals } from "@/modules/Shell/components/modals";
import { AskBar } from "@/modules/Shell/components/ask-bar";
import { ConnectorsModal } from "@/modules/Shell/components/connectors-modal";
import { NewJobDialog } from "@/modules/Shell/components/new-job-dialog";
import { Palette } from "@/modules/Shell/components/palette";

export function GlobalOverlays() {
  const { modal, openModal, closeModal } = useUi();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openModal("palette");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openModal]);

  return (
    <>
      <NewShortDialog
        stage={modal === "newshort" ? "Ideas" : null}
        onClose={closeModal}
      />
      <NewJobDialog
        open={modal === "newjob"}
        onClose={closeModal}
      />
      <AskBar />
      <Palette
        open={modal === "palette"}
        onClose={closeModal}
      />
      <Modals />
      <ConnectorsModal />
    </>
  );
}
