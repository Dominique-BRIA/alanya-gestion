"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Hourglass, SmartphoneNfc } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { usePermissions } from "@/hooks/usePermissions";
import { api } from "@/lib/api";
import { erreurServeur } from "@/lib/erreur-serveur";

interface Appareil {
  appareil: string;
  demandePar: string;
  demandeLe: string;
  recuLe: string | null;
}

/**
 * Bloquer un compte ET effacer ce que ses appareils gardent de lui
 * (30/12/2026). Un appareil éteint obéit à son retour en ligne : l'écran ne dit
 * « effacé » que quand l'appareil l'a confirmé.
 */
export function EffacementAppareils({ id, nom, onChange }: { id: string; nom: string; onChange: () => void }) {
  const { can } = usePermissions();
  const { addToast } = useToast();
  const qc = useQueryClient();
  const [ouvert, setOuvert] = useState(false);
  const [motif, setMotif] = useState("");
  const permis = can("users.ban");
  const cle = ["admin-user-effacement", id];
  const { data } = useQuery({
    queryKey: cle,
    queryFn: async () => (await api.get(`/admin/users/${id}/effacement`)).data.appareils as Appareil[],
    enabled: permis,
    refetchInterval: (q) => (q.state.data?.some((a) => !a.recuLe) ? 15_000 : false),
  });
  const effacer = useMutation({
    mutationFn: async () => (await api.post(`/admin/users/${id}/effacement`, { reason: motif.trim() || undefined })).data.appareils as Appareil[],
    onSuccess: (appareils) => {
      qc.setQueryData(cle, appareils);
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      addToast({
        title: "Compte bloqué",
        description: appareils.length ? "Ses appareils ont reçu l'ordre d'effacer ses données." : "Aucun appareil connu pour ce compte.",
        variant: "success",
      });
      setOuvert(false);
      setMotif("");
      onChange();
    },
    onError: (e) => addToast({ title: "Action impossible", description: erreurServeur(e), variant: "error" }),
  });
  if (!permis) return null;

  return (
    <div className="w-full space-y-3">
      <Button variant="outline" className="w-full justify-start text-red-600 border-red-200 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950" onClick={() => setOuvert(true)}>
        <SmartphoneNfc className="mr-2 h-4 w-4" />
        Bloquer et effacer ses appareils
      </Button>
      {!!data?.length && (
        <ul className="space-y-1.5 text-sm">
          {data.map((a, i) => (
            <li key={i} className="flex items-start gap-2">
              {a.recuLe ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              <span>
                {a.appareil} :{" "}
                {a.recuLe
                  ? `données effacées le ${new Date(a.recuLe).toLocaleString("fr-FR")}`
                  : `effacement demandé le ${new Date(a.demandeLe).toLocaleString("fr-FR")}, en attente de l'appareil`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={ouvert}
        onOpenChange={setOuvert}
        title={`Bloquer ${nom} et effacer ses appareils ?`}
        description="Le compte est déconnecté tout de suite et ne peut plus se connecter. Ses messages, contacts et fichiers gardés par l'application sont effacés de ses appareils, dès qu'ils sont en ligne. Vous pourrez débannir le compte ensuite."
        confirmLabel="Bloquer et effacer"
        variant="destructive"
        pending={effacer.isPending}
        onConfirm={() => effacer.mutate()}
      >
        <div className="space-y-1.5">
          <Label htmlFor="motif-effacement">Motif</Label>
          <Input
            id="motif-effacement"
            value={motif}
            maxLength={255}
            placeholder="Téléphone perdu, départ de l'organisation…"
            onChange={(e) => setMotif(e.target.value)}
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
