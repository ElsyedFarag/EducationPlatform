import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field, Spinner, EmptyState, PageTitle } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { FormFooter } from "@/components/FormFooter";
import { Modal } from "@/components/Modal";
import { StatusBadge } from "@/components/StatusBadge";
import { PAGE_SIZE, Pagination } from "@/components/Pagination";
import { createParent, pageParents, updateParent, type Parent } from "@/features/students/api";
import { ResetPasswordDialog } from "@/features/students/ResetPasswordDialog";
import { errorMessage } from "@/utils/errors";
import { EMAIL_REGEX, PHONE_REGEX, passwordIssue } from "@/utils/password";

const schema = z
  .object({
    mode: z.enum(["create", "edit"]),
    fullName: z.string().trim().min(3, "الاسم يجب ألا يقل عن 3 أحرف").max(200),
    email: z.string(),
    phoneNumber: z.string().regex(PHONE_REGEX, "رقم الجوال غير صحيح").or(z.literal("")),
    password: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.mode !== "create") return;
    if (!EMAIL_REGEX.test(v.email)) ctx.addIssue({ code: "custom", path: ["email"], message: "البريد الإلكتروني غير صحيح" });
    const pw = passwordIssue(v.password);
    if (pw) ctx.addIssue({ code: "custom", path: ["password"], message: pw });
  });
type Values = z.infer<typeof schema>;

function ParentForm({ parent, onClose }: { parent?: Parent; onClose: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      mode: parent ? "edit" : "create",
      fullName: parent?.fullName ?? "",
      email: parent?.email ?? "",
      phoneNumber: parent?.phoneNumber ?? "",
      password: "",
    },
  });

  const save = useMutation({
    mutationFn: (v: Values) =>
      parent
        ? updateParent(parent.id, { fullName: v.fullName, phoneNumber: v.phoneNumber || undefined })
        : createParent({
            fullName: v.fullName,
            email: v.email.trim(),
            phoneNumber: v.phoneNumber || undefined,
            password: v.password,
          }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["parents"] });
      void qc.invalidateQueries({ queryKey: ["student"] });
      onClose();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal title={parent ? "تعديل ولي الأمر" : "إضافة ولي أمر"} onClose={onClose}>
      <form
        onSubmit={handleSubmit((v) => {
          setError(null);
          save.mutate(v);
        })}
        className="space-y-4"
        noValidate
      >
        <input type="hidden" {...register("mode")} />
        <Field label="الاسم الكامل" error={errors.fullName?.message} {...register("fullName")} />
        {!parent && (
          <>
            <Field label="البريد الإلكتروني" type="email" dir="ltr" error={errors.email?.message} {...register("email")} />
            <Field
              label="كلمة المرور المبدئية"
              type="text"
              dir="ltr"
              autoComplete="off"
              error={errors.password?.message}
              {...register("password")}
            />
          </>
        )}
        <Field label="رقم الجوال (اختياري)" type="tel" dir="ltr" error={errors.phoneNumber?.message} {...register("phoneNumber")} />
        <FormFooter pending={save.isPending} error={error} onCancel={onClose} />
      </form>
    </Modal>
  );
}

export function ParentsPage() {
  const [editing, setEditing] = useState<Parent | "new" | null>(null);
  const [resetting, setResetting] = useState<Parent | null>(null);
  const [page, setPage] = useState(1);
  const parents = useQuery({ queryKey: ["parents", "page", page], queryFn: () => pageParents(page, PAGE_SIZE), placeholderData: keepPreviousData });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle>أولياء الأمور</PageTitle>
        <Button onClick={() => setEditing("new")}>+ إضافة ولي أمر</Button>
      </div>

      {parents.isPending ? (
        <Spinner />
      ) : parents.isError ? (
        <Alert>تعذر تحميل البيانات. تأكد من تشغيل الـ API.</Alert>
      ) : parents.data.items.length === 0 ? (
        <EmptyState title="لا يوجد أولياء أمور بعد" />
      ) : (
        <DataTable headers={["الاسم", "البريد", "الجوال", "الحالة", "الأبناء", ""]}>
          {parents.data.items.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-3 font-semibold">{p.fullName}</td>
              <td className="px-4 py-3" dir="ltr">{p.email}</td>
              <td className="px-4 py-3" dir="ltr">{p.phoneNumber ?? "—"}</td>
              <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
              <td className="px-4 py-3">{p.childrenCount}</td>
              <td className="flex gap-2 px-4 py-3">
                <Button variant="ghost" onClick={() => setEditing(p)}>
                  تعديل
                </Button>
                <Button variant="ghost" onClick={() => setResetting(p)}>
                  كلمة المرور
                </Button>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      {parents.data && <Pagination page={page} total={parents.data.total} onPage={setPage} />}

      <p className="text-sm text-slate-500">لربط ولي الأمر بطالب، افتح ملف الطالب من صفحة «الطلاب».</p>

      {resetting && (
        <ResetPasswordDialog kind="parents" id={resetting.id} name={resetting.fullName} onClose={() => setResetting(null)} />
      )}
      {editing !== null && (
        <ParentForm parent={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
