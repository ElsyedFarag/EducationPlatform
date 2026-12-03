import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field, PageTitle, Spinner } from "@/components/ui";
import { confirmDialog } from "@/components/Confirm";
import { errorMessage } from "@/utils/errors";
import { removeMyPhoto, updateMyProfile, uploadMyPhoto, type MyProfile } from "./api";
import { useAuth } from "@/features/auth/AuthContext";
import { PushToggle } from "@/pwa/PushToggle";
import { MyAvatar, myProfileKey, useMyProfile } from "./MyAvatar";

const ROLE_LABEL: Record<MyProfile["role"], string> = { Teacher: "المدرس", Student: "طالب", Parent: "ولي أمر" };
const MAX_BYTES = 3 * 1024 * 1024;

/** Every signed-in user (teacher, student, parent) edits their own picture, name and phone here. */
export function ProfilePage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const q = useMyProfile();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (q.data) {
      setName(q.data.fullName);
      setPhone(q.data.phoneNumber ?? "");
    }
  }, [q.data]);

  const done = (text: string) => (p: MyProfile) => {
    qc.setQueryData(myProfileKey(user?.id), p);
    setMsg({ tone: "success", text });
  };
  const fail = (e: unknown) => setMsg({ tone: "error", text: errorMessage(e) });

  const save = useMutation({
    mutationFn: () => updateMyProfile({ fullName: name.trim(), phoneNumber: phone.trim() || undefined }),
    onSuccess: done("تم حفظ بياناتك"),
    onError: fail,
  });
  const upload = useMutation({ mutationFn: uploadMyPhoto, onSuccess: done("تم تحديث صورتك"), onError: fail });
  const remove = useMutation({ mutationFn: removeMyPhoto, onSuccess: done("تم حذف الصورة"), onError: fail });

  if (q.isPending) return <Spinner />;
  if (q.isError || !q.data) return <Alert>تعذر تحميل ملفك الشخصي</Alert>;
  const p = q.data;
  const busy = save.isPending || upload.isPending || remove.isPending;

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setMsg({ tone: "error", text: "الصورة يجب أن تكون JPG أو PNG أو WebP" });
    if (f.size > MAX_BYTES) return setMsg({ tone: "error", text: "حجم الصورة يجب ألا يتجاوز 3 ميجابايت" });
    setMsg(null);
    upload.mutate(f);
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageTitle>ملفي الشخصي</PageTitle>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <section className="card flex items-center gap-4 p-5">
        <MyAvatar size={88} />
        <div className="min-w-0 space-y-2">
          <div>
            <p className="truncate text-lg font-bold text-slate-900">{p.fullName}</p>
            <p className="text-sm text-slate-500">
              {ROLE_LABEL[p.role]}
              {p.gradeName && ` · ${p.gradeName}`}
              {p.academicYearName && ` · ${p.academicYearName}`}
            </p>
          </div>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => file.current?.click()}>
              {upload.isPending ? "جارٍ الرفع..." : p.photoVersion ? "تغيير الصورة" : "رفع صورة"}
            </Button>
            {p.photoVersion && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={async () => {
                  if (await confirmDialog({ message: "حذف صورتك الشخصية؟", confirmLabel: "حذف", danger: true })) remove.mutate();
                }}
              >
                حذف
              </Button>
            )}
          </div>
          <p className="text-xs text-slate-400">JPG أو PNG أو WebP، حتى 3 ميجابايت.</p>
        </div>
      </section>

      <section className="card p-5">
        <PushToggle />
      </section>

      <form
        className="card space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          setMsg(null);
          if (name.trim().length < 2) return setMsg({ tone: "error", text: "اكتب اسمك" });
          save.mutate();
        }}
      >
        <Field label="الاسم" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        <Field label="رقم الجوال (اختياري)" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
        <Field label="البريد الإلكتروني" dir="ltr" value={p.email} readOnly disabled />
        <p className="-mt-2 text-xs text-slate-500">البريد هو اسم دخولك، ولتغييره تواصل مع المدرس.</p>
        <div className="flex justify-end">
          <Button type="submit" disabled={busy}>
            {save.isPending ? "جارٍ الحفظ…" : "حفظ التغييرات"}
          </Button>
        </div>
      </form>
    </div>
  );
}
