import type { Metadata } from "next";
import { Logo } from "@/components/ui/icon";
import { signInUrl } from "@/lib/api/client";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="flex w-full max-w-[420px] flex-col gap-5 rounded-card bg-s1 p-8">
        <div className="flex items-center gap-2.5 text-[17px] font-bold">
          <Logo name="booq" size={32} />
          <span>
            boo<b className="text-blue2">q</b>
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-bold">Sign in to booq</h1>
          <p className="text-t2">Access is limited to Google accounts that have been added.</p>
        </div>
        <a
          href={signInUrl()}
          className="inline-flex h-11 items-center justify-center gap-2.5 rounded-full bg-blue px-5 font-semibold text-white transition hover:bg-blue2 active:scale-[0.98]"
        >
          Sign in with Google
        </a>
      </div>
    </main>
  );
}
