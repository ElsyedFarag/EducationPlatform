import { useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/ui";

type Options = { title?: string; message: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type Pending = Options & { resolve: (ok: boolean) => void };

let show: ((p: Pending) => void) | null = null;

/** Styled replacement for window.confirm. Works anywhere (no hook): `if (await confirmDialog("...")) ...`
 *  Needs <ConfirmHost /> mounted once near the app root. Falls back to the browser dialog if it is not mounted. */
export function confirmDialog(input: string | Options): Promise<boolean> {
  const o: Options = typeof input === "string" ? { message: input } : input;
  if (!show) return Promise.resolve(window.confirm(o.message));
  return new Promise((resolve) => show!({ ...o, resolve }));
}

export function ConfirmHost() {
  const [queue, setQueue] = useState<Pending[]>([]);
  const current = queue[0];

  useEffect(() => {
    show = (p) => setQueue((q) => [...q, p]);
    return () => {
      show = null;
    };
  }, []);

  if (!current) return null;
  const close = (ok: boolean) => {
    current.resolve(ok);
    setQueue((q) => q.slice(1));
  };

  return (
    <Modal title={current.title ?? "تأكيد الإجراء"} onClose={() => close(false)}>
      <p className="whitespace-pre-line text-sm leading-7 text-slate-700">{current.message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => close(false)}>
          {current.cancelLabel ?? "تراجع"}
        </Button>
        <button
          onClick={() => close(true)}
          className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm transition active:scale-[0.98] ${
            current.danger === false ? "bg-indigo-600 hover:bg-indigo-700" : "bg-red-600 hover:bg-red-700"
          }`}
        >
          {current.confirmLabel ?? "نعم، تأكيد"}
        </button>
      </div>
    </Modal>
  );
}
