import { useQuery } from "@tanstack/react-query";
import { api, apiUrl } from "@/services/http";

// The teacher edits this profile from "إعدادات المنصة" and it is stored in the database.
// The VITE_* values are only a fallback for a fresh install, before anything has been saved.
const env = import.meta.env;
const e = (k: string) => ((env[k] as string | undefined) ?? "").trim();

export type SiteStat = { value: string; label: string };
export type Site = {
  teacherName: string;
  subject: string;
  stages: string;
  bio: string;
  whatsapp: string;
  email: string;
  stats: SiteStat[];
  photoUrl: string;
};

type ApiSite = {
  teacherName: string;
  subject: string;
  stages: string;
  bio: string;
  whatsApp: string;
  contactEmail: string;
  stats: SiteStat[];
  photoUrl: string | null;
};

const parseStats = (raw: string): SiteStat[] =>
  raw
    .split(";")
    .map((p) => p.split("|").map((x) => x.trim()))
    .filter((p) => p.length === 2 && p[0] && p[1])
    .slice(0, 4)
    .map(([value, label]) => ({ value, label }));

export const ENV_SITE: Site = {
  teacherName: e("VITE_TEACHER_NAME"),
  subject: e("VITE_SUBJECT"),
  stages: e("VITE_STAGES"),
  bio: e("VITE_BIO"),
  whatsapp: e("VITE_WHATSAPP").replace(/[^\d]/g, ""),
  email: e("VITE_CONTACT_EMAIL"),
  stats: parseStats(e("VITE_STATS")),
  photoUrl: e("VITE_PHOTO_URL"),
};

/** Public profile of the teacher. Shows the fallback instantly, then the saved profile. */
export function useSite(): Site {
  const q = useQuery({
    queryKey: ["site-profile"],
    queryFn: () => api<ApiSite>("/api/public/site", { auth: false }),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const d = q.data;
  if (!d) return ENV_SITE;
  const pick = (saved: string, fallback: string) => saved || fallback;
  return {
    teacherName: pick(d.teacherName, ENV_SITE.teacherName),
    subject: pick(d.subject, ENV_SITE.subject),
    stages: pick(d.stages, ENV_SITE.stages),
    bio: pick(d.bio, ENV_SITE.bio),
    whatsapp: pick(d.whatsApp, ENV_SITE.whatsapp),
    email: pick(d.contactEmail, ENV_SITE.email),
    stats: d.stats.length ? d.stats : ENV_SITE.stats,
    photoUrl: d.photoUrl ? apiUrl(d.photoUrl) : ENV_SITE.photoUrl,
  };
}
