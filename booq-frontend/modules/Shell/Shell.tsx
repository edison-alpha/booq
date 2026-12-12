"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { ErrorState } from "@/components/empty/error-state";
import { GlobalOverlays } from "@/modules/Shell/components/overlays";
import { Sidebar } from "@/modules/Shell/components/sidebar";
import { Topbar } from "@/modules/Shell/components/topbar";
import { useSession } from "@/modules/Shell/hooks/useSession";

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { me, user, failed, signOut } = useSession();
  const { collapsed, mobileNav, setMobileNav } = useUi();

  useEffect(() => {
    setMobileNav(false);
  }, [path, setMobileNav]);

  if (failed && me.error)
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <ErrorState
          message={me.error.message}
          onRetry={() => me.refetch()}
        />
      </div>
    );
  if (!user)
    return (
      <div
        className="min-h-screen"
        aria-busy="true"
        aria-label="Loading session"
      />
    );

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-blue focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      <Sidebar
        user={user}
        onSignOut={signOut}
      />
      <AnimatePresence>
        {mobileNav && (
          <motion.div
            className="fixed inset-0 z-55 bg-black/55 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileNav(false)}
          />
        )}
      </AnimatePresence>

      <div
        className={cn(
          "flex min-h-screen flex-col transition-[margin] duration-200",
          collapsed ? "lg:ml-[68px]" : "lg:ml-[264px]",
        )}
      >
        <Topbar />
        <motion.main
          key={path}
          id="main"
          className={cn(
            "flex w-full flex-col",
            path === "/" ? "max-w-none" : "max-w-[1520px] gap-4 px-4 pb-14 pt-4 sm:px-8",
          )}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          {children}
        </motion.main>
      </div>
      <GlobalOverlays />
    </>
  );
}
