import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field, Spinner } from "@/components/ui";
import { api, apiUrl } from "@/services/http";
import { errorMessage } from "@/utils/errors";

type Profile = {
  teacherName: string;
  subject: string;
  stages: string;
  bio: string;
  whatsApp: string;
  contactEmail: string;
  stats: string;
  photoUrl: string | null;
};

const area =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none transition hover:border-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/25";

/** The teacher's public profile: everything the home page shows, edited here instead of in config files. */
export function ProfileSection() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["profile-edit"], queryFn: () => api<Profile>("/api/settings/profile") });
  const [form, setForm] = useState<Profile | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (q.data && !form) setForm(q.data);
  }, [q.data, form]);

  const refresh = (p: Profile) => {
    qc.setQueryData(["profile-edit"], p);
    void qc.invalidateQueries({ queryKey: ["site-profile"] }); // the home page picks the change up
  };

  const save = useMutation({
    mutationFn: (f: Profile) =>
      api<Profile>("/api/settings/profile", {
        method: "PUT",
        body: { ...f, whatsApp: f.whatsApp, stats: f.stats },
      }),
    onSuccess: (p) => {
      refresh(p);
      setForm(p);
      setMsg({ tone: "success", text: "تم حفظ ملفك وسيظهر في الصفحة الرئيسية" });
    },
    onError: (e) => setMsg({ tone: "error", text: errorMessage(e) }),
  });

  const upload = useMutation({
    mutationFn: (f: File) => {
      const body = new FormData();
      body.append("file", f);
      return api<Profile>("/api/settings/photo", { method: "POST", body });
    },
    onSuccess: (p) => {
      refresh(p);
      setForm((cur) => (cur ? { ...cur, photoUrl: p.photoUrl } : p));
      setMsg({ tone: "success", text: "تم تحديث الصورة" });
    },
    onError: (e) => setMsg({ tone: "error", text: errorMessage(e) }),
  });

  const remove = useMutation({
    mutationFn: () => api<Profile>("/api/settings/photo", { method: "DELETE" }),
    onSuccess: (p) => {
      refresh(p);
      setForm((cur) => (cur ? { ...cur, photoUrl: null } : p));
      setMsg({ tone: "success", text: "تم حذف الصورة" });
    },
    onError: (e) => setMsg({ tone: "error", text: errorMessage(e) }),
  });

  if (q.isPending || !form) return q.isError ? <Alert>تعذر تحميل ملفك</Alert> : <Spinner />;
  const set = (k: keyof Profile) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const busy = save.isPending || upload.isPending || remove.isPending;

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h3 className="text-lg font-bold">ملفك في الصفحة الرئيسية</h3>
        <p className="mt-1 text-sm text-slate-500">هذه البيانات يراها كل زائر للمنصة. اترك أي حقل فارغاً ليختفي.</p>
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <div className="flex items-center gap-4">
        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-indigo-50">
          {form.photoUrl ? (
            <img src={apiUrl(form.photoUrl)} alt="صورتك" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-3xl text-indigo-300" aria-hidden>
              ن
            </div>
          )}
        </div>
        <div className="space-y-2">
          <input
            ref={file}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload.mutate(f);
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => file.current?.click()}>
              {upload.isPending ? "جارٍ الرفع..." : form.photoUrl ? "تغيير الصورة" : "رفع صورة"}
            </Button>
            {form.photoUrl && (
              <Button type="button" variant="ghost" disabled={busy} onClick={() => remove.mutate()}>
                حذف
              </Button>
            )}
          </div>
          <p className="text-xs text-slate-500">JPG أو PNG أو WebP حتى 3 ميجابايت. الأفضل صورة طولية بوجه واضح.</p>
        </div>
      </div>

      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          setMsg(null);
          save.mutate(form);
        }}
      >
        <Field label="اسمك" value={form.teacherName} onChange={set("teacherName")} maxLength={100} placeholder="مثال: أحمد العتيبي" />
        <Field label="المادة" value={form.subject} onChange={set("subject")} maxLength={100} placeholder="مثال: الرياضيات" />
        <div className="sm:col-span-2">
          <Field label="المراحل التي تدرّسها" value={form.stages} onChange={set("stages")} maxLength={200} placeholder="مثال: المتوسط والثانوي" />
        </div>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold text-slate-700">نبذة عنك</span>
          <textarea className={area} rows={4} maxLength={600} value={form.bio} onChange={set("bio")} placeholder="جملتان أو ثلاث عن خبرتك وأسلوبك" />
          <span className="mt-1 block text-xs text-slate-500">{form.bio.length} / 600</span>
        </label>
        <Field label="واتساب" dir="ltr" inputMode="numeric" value={form.whatsApp} onChange={set("whatsApp")} maxLength={30} placeholder="966500000000" />
        <Field label="بريد التواصل" type="email" dir="ltr" value={form.contactEmail} onChange={set("contactEmail")} maxLength={256} />
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold text-slate-700">أرقام تعرضها (حتى 4)</span>
          <input className={area} value={form.stats} onChange={set("stats")} maxLength={400} placeholder="10+|سنوات خبرة;500+|طالب;98%|نسبة النجاح" />
          <span className="mt-1 block text-xs text-slate-500">اكتب كل رقم ووصفه بهذا الشكل: الرقم|الوصف، وافصل بين الأرقام بـ ؛ أو ;</span>
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy}>
            {save.isPending ? "جارٍ الحفظ..." : "حفظ"}
          </Button>
        </div>
      </form>
    </section>
  );
}
