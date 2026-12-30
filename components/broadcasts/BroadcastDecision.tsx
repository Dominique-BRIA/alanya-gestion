"use client";

import { useState } from "react";
import { Check, Hourglass, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { useAdminProfile } from "@/hooks/useAdminProfile";
import { useDecideBroadcast } from "@/hooks/useBroadcasts";
import { usePermissions } from "@/hooks/usePermissions";
import { erreurServeur } from "@/lib/erreur-serveur";
import type { Broadcast } from "@/types";

/**
 * La seconde personne (30/12/2026) : celle qui a écrit une diffusion ne peut
 * pas la valider. Le serveur le refuse ; l'écran l'explique.
 */
export function BroadcastDecision({ b }: { b: Broadcast }) {
  const { can } = usePermissions();
  const { data: profil } = useAdminProfile();
  const decider = useDecideBroadcast();
  const { addToast } = useToast();
  const [geste, setGeste] = useState<"valider" | "refuser" | null>(null);
  const [motif, setMotif] = useState("");

  if (b.status === "rejected") {
    return (
      <p className="flex max-w-[260px] items-start gap-1.5 text-xs text-red-700 dark:text-red-300">
        <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Refusée{b.decidedByName ? ` par ${b.decidedByName}` : ""}
          {b.rejectionReason ? ` : ${b.rejectionReason}` : ""}
        </span>
      </p>
    );
  }
  if (b.status !== "pending_approval") return null;

  const deMoi = profil?.alanyaID === b.createdBy;
  const envoyer = () =>
    decider.mutate(
      { id: b.id, valider: geste === "valider", motif: motif.trim() || undefined },
      {
        onSuccess: () => {
          addToast({ title: geste === "valider" ? "Diffusion validée" : "Diffusion refusée", variant: "success" });
          setGeste(null);
          setMotif("");
        },
        onError: (e) => addToast({ title: "Décision impossible", description: erreurServeur(e), variant: "error" }),
      },
    );

  return (
    <div className="flex flex-col items-start gap-2 lg:items-end">
      <span className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
        <Hourglass className="h-3.5 w-3.5" />
        À valider
      </span>
      {can("broadcasts.validate") && !deMoi ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setGeste("valider")}>
            <Check className="mr-1 h-4 w-4" /> Valider
          </Button>
          <Button size="sm" variant="outline" onClick={() => setGeste("refuser")}>
            Refuser
          </Button>
        </div>
      ) : (
        <span className="max-w-[240px] text-xs text-zinc-500 lg:text-right">
          {deMoi ? "Une autre personne doit la valider." : "En attente d'une personne chargée de valider."}
        </span>
      )}

      <ConfirmDialog
        open={geste !== null}
        onOpenChange={(o) => !o && setGeste(null)}
        title={geste === "valider" ? "Valider et envoyer cette diffusion ?" : "Refuser cette diffusion ?"}
        description={
          geste === "valider"
            ? `Elle partira à ${(b.estimate ?? 0).toLocaleString("fr-FR")} destinataires, et ne se reprend pas.`
            : "Elle ne partira pas. Son auteur verra votre motif."
        }
        confirmLabel={geste === "valider" ? "Valider et envoyer" : "Refuser"}
        variant={geste === "refuser" ? "destructive" : "default"}
        pending={decider.isPending}
        onConfirm={envoyer}
      >
        <p className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
          {b.content || "Sans texte"}
        </p>
        {geste === "refuser" && (
          <div className="mt-3 space-y-1.5">
            <Label htmlFor={`refus-${b.id}`}>Motif du refus</Label>
            <Textarea id={`refus-${b.id}`} value={motif} maxLength={500} onChange={(e) => setMotif(e.target.value)} />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
