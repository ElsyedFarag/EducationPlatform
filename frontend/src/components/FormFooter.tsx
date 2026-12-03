import { Alert, Button } from "@/components/ui";

export function FormFooter({ pending, error, onCancel }: { pending: boolean; error: string | null; onCancel: () => void }) {
  return (
    <>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          إلغاء
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "جارٍ الحفظ..." : "حفظ"}
        </Button>
      </div>
    </>
  );
}
