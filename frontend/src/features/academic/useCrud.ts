import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Crud } from "./api";

export function useCrud<T extends { id: string }, I>(key: string, a: Crud<T, I>) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: [key] });

  const list = useQuery({ queryKey: [key], queryFn: () => a.list() });
  const save = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: I }) => (id ? a.update(id, body) : a.create(body)),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: string) => a.remove(id),
    onSuccess: invalidate,
  });
  return { list, save, remove };
}
