import { useState, type ReactNode } from "react";
import { Alert, Button, Spinner, EmptyState } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { Modal } from "@/components/Modal";
import { errorMessage } from "@/utils/errors";
import type { Crud } from "./api";
import { useCrud } from "./useCrud";
import { confirmDialog } from "@/components/Confirm";

export type FormProps<T, I> = {
  initial?: T;
  pending: boolean;
  error: string | null;
  onSubmit: (values: I) => void;
  onCancel: () => void;
};

type Props<T extends { id: string }, I> = {
  title: string;
  addLabel: string;
  entityLabel: string;
  queryKey: string;
  api: Crud<T, I>;
  headers: string[];
  cells: (item: T) => ReactNode[];
  extraActions?: (item: T) => ReactNode;
  Form: (props: FormProps<T, I>) => ReactNode;
  confirmDelete: (item: T) => string;
};

export function CrudTab<T extends { id: string }, I>(props: Props<T, I>) {
  const { Form } = props;
  const { list, save, remove } = useCrud<T, I>(props.queryKey, props.api);
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const current = editing !== null && editing !== "new" ? editing : undefined;

  const open = (v: T | "new") => {
    setFormError(null);
    setEditing(v);
  };

  const submit = (body: I) =>
    save.mutate(
      { id: current?.id, body },
      { onSuccess: () => setEditing(null), onError: (e) => setFormError(errorMessage(e)) },
    );

  const del = async (item: T) => {
    if (!(await confirmDialog(props.confirmDelete(item)))) return;
    setError(null);
    remove.mutate(item.id, { onError: (e) => setError(errorMessage(e)) });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">{props.title}</h3>
        <Button onClick={() => open("new")}>+ {props.addLabel}</Button>
      </div>

      {error && <Alert>{error}</Alert>}

      {list.isPending ? (
        <Spinner />
      ) : list.isError ? (
        <Alert>تعذر تحميل البيانات. تأكد من تشغيل الـ API ثم أعد المحاولة.</Alert>
      ) : list.data.length === 0 ? (
        <EmptyState title="لا توجد بيانات بعد" />
      ) : (
        <DataTable headers={[...props.headers, "إجراءات"]}>
          {list.data.map((item) => (
            <tr key={item.id}>
              {props.cells(item).map((c, i) => (
                <td key={i} className="px-4 py-3">
                  {c}
                </td>
              ))}
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  {props.extraActions?.(item)}
                  <Button variant="ghost" onClick={() => open(item)}>
                    تعديل
                  </Button>
                  <Button variant="danger" disabled={remove.isPending} onClick={() => void del(item)}>
                    حذف
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      {editing !== null && (
        <Modal title={`${current ? "تعديل" : "إضافة"} ${props.entityLabel}`} onClose={() => setEditing(null)}>
          <Form
            initial={current}
            pending={save.isPending}
            error={formError}
            onSubmit={submit}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </div>
  );
}
