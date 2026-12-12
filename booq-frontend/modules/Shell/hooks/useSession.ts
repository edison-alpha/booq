import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, setToken } from "@/lib/api/client";
import { useMe } from "@/lib/api/hooks";

/** Current user. Sends the browser to /signin on 401 and exposes `signOut`. */
export function useSession() {
  const router = useRouter();
  const me = useMe();
  const unauthorized = me.error instanceof ApiError && me.error.status === 401;

  useEffect(() => {
    if (unauthorized) router.replace("/signin");
  }, [unauthorized, router]);

  async function signOut() {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setToken(null);
      router.replace("/signin");
    }
  }

  return { me, user: me.data, failed: !!me.error && !unauthorized, signOut };
}
