import type { Metadata } from "next";
import { Logo } from "@/components/icon/logo";
import { GoogleButton } from "@/components/auth/google-button";

export const metadata: Metadata = { title: "Sign in" };

/** Photo order of the left panel: snake, dog, cat, parrot, gecko, hamster, betta, snake, dog. */
const PHOTOS = ["snake", "dog", "cat", "parrot", "gecko", "hamster", "betta", "snake", "dog"];

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div
        aria-hidden="true"
        className="hidden grid-cols-3 content-center gap-3.5 overflow-hidden bg-s1 p-7 lg:grid"
      >
        {PHOTOS.map((name, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            alt=""
            src={`/media/${name}.jpg`}
            className={`w-full rounded-[14px] object-cover ${i % 2 ? "h-[220px]" : "h-[180px]"} ${i % 3 === 1 ? "mt-10" : ""}`}
          />
        ))}
      </div>
      <div className="grid place-items-center p-8">
        <div className="flex w-full max-w-[380px] flex-col gap-[18px]">
          <Logo
            name="booq"
            size={40}
          />
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[28px] font-bold">Sign in to booq</h1>
            <p className="text-t2">Make, schedule and track short videos in one place.</p>
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-s2 px-4 py-3 text-[13px] text-red"
            >
              {error}
            </p>
          )}
          <GoogleButton />
          <span className="text-xs text-t3">Access is limited to Google accounts that have been added.</span>
        </div>
      </div>
    </main>
  );
}
