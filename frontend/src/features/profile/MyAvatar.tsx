import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthContext";
import { fetchMyPhoto, getMyProfile } from "./api";

// Keyed by user id so a second person signing in on the same browser never sees the first one's data.
export const myProfileKey = (userId: string | undefined) => ["my-profile", userId] as const;

export function useMyProfile() {
  const { user } = useAuth();
  return useQuery({ queryKey: myProfileKey(user?.id), enabled: !!user, queryFn: getMyProfile, staleTime: 5 * 60_000 });
}

/** The photo needs the sign-in token, so it is fetched as a blob and shown through an object URL. */
export function useMyPhotoUrl(version: string | null | undefined) {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["my-photo", user?.id, version], queryFn: fetchMyPhoto, enabled: !!version, staleTime: Infinity, gcTime: 30 * 60_000 });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!q.data) return setUrl(null);
    const u = URL.createObjectURL(q.data);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [q.data]);
  return version ? url : null;
}

/** Round picture of the signed-in user, or their first letter when there is no picture. */
export function MyAvatar({ size = 36, className = "" }: { size?: number; className?: string }) {
  const { data } = useMyProfile();
  const url = useMyPhotoUrl(data?.photoVersion);
  const initial = (data?.fullName ?? data?.email ?? "؟").trim().charAt(0).toUpperCase();
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 font-bold text-indigo-700 ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden
    >
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : initial}
    </span>
  );
}
