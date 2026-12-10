import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createFenetre,
  deleteFenetre,
  fetchApplication,
  fetchFenetres,
  updateFenetre,
  updateReglagesApplication,
  uploadApk,
  type FenetreSaisie,
  type ReglagesApplication,
} from "@/lib/api/application";

const CLE_APPLICATION = ["admin-application"];
const CLE_FENETRES = ["admin-fenetres"];

export function useApplication() {
  return useQuery({ queryKey: CLE_APPLICATION, queryFn: fetchApplication });
}

export function useUpdateReglagesApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<ReglagesApplication>) => updateReglagesApplication(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CLE_APPLICATION });
      qc.invalidateQueries({ queryKey: ["admin-audit"] });
    },
  });
}

export function useUploadApk() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { fichier: File; build?: string; version?: string; ancien?: boolean; onProgress?: (p: number) => void }) =>
      uploadApk(v.fichier, { build: v.build, version: v.version, ancien: v.ancien }, v.onProgress),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLE_APPLICATION }),
  });
}

export function useFenetres() {
  return useQuery({ queryKey: CLE_FENETRES, queryFn: fetchFenetres });
}

export function useEnregistrerFenetre() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, saisie }: { id?: number; saisie: FenetreSaisie }) =>
      id ? updateFenetre(id, saisie) : createFenetre(saisie),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLE_FENETRES }),
  });
}

export function useSupprimerFenetre() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteFenetre(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLE_FENETRES }),
  });
}
