import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { decideEnseigne, fetchEnseignes, type DecisionEnseigne, type StatutEnseigne } from "@/lib/api/enseignes";

const LISTE = ["admin-enseignes"];

export function useEnseignes(statut: StatutEnseigne | "toutes", q: string) {
  return useQuery({
    queryKey: [...LISTE, statut, q],
    queryFn: () => fetchEnseignes(statut, q),
    // Les décisions peuvent venir de la plateforme partenaires : la file se relit seule.
    refetchInterval: 60_000,
  });
}

export function useDecisionEnseigne() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; decision: DecisionEnseigne; motif?: string }) =>
      decideEnseigne(v.id, v.decision, v.motif),
    onSettled: () => qc.invalidateQueries({ queryKey: LISTE }),
  });
}
