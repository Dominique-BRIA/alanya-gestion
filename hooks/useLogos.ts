import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteLogo, fetchLogos, updateLogo, uploadLogo, type LogoSite } from "@/lib/api/logos";

const CLE_LOGOS = ["admin-logos"];

export function useLogos() {
  return useQuery({ queryKey: CLE_LOGOS, queryFn: fetchLogos });
}

function useInvalider() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: CLE_LOGOS });
    qc.invalidateQueries({ queryKey: ["admin-audit"] });
  };
}

export function useDeposerLogo() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: ({ image, nom }: { image: Blob; nom: string }) => uploadLogo(image, nom),
    onSuccess: invalider,
  });
}

export function useModifierLogo() {
  const invalider = useInvalider();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Pick<LogoSite, "nom" | "actif" | "debut" | "fin">> }) =>
      updateLogo(id, patch),
    onSuccess: invalider,
  });
}

export function useSupprimerLogo() {
  const invalider = useInvalider();
  return useMutation({ mutationFn: (id: string) => deleteLogo(id), onSuccess: invalider });
}
