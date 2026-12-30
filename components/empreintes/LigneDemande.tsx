"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Download, Eye, Hourglass, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  deciderDemande,
  lireRapport,
  lireResultat,
  type DemandeEmpreinte,
  type ResultatEmpreinte,
  type StatutDemande,
} from "@/lib/api/empreintes";
import { enBlocs, LIBELLE_COMPARAISON, lignesTrace, tailleLisible } from "@/lib/empreinte";
import { erreurServeur } from "@/lib/erreur-serveur";

const STATUT: Record<StatutDemande, { libelle: string; icone: typeof Clock }> = {
  en_attente: { libelle: "En attente d'autorisation", icone: Hourglass },
  autorisee: { libelle: "Autorisée", icone: CheckCircle2 },
  refusee: { libelle: "Refusée", icone: XCircle },
  expiree: { libelle: "Expirée", icone: Clock },
};

const quand = (iso: string) => new Date(iso).toLocaleString("fr-FR");

export function LigneDemande({ demande: d }: { demande: DemandeEmpreinte }) {
  const qc = useQueryClient();
  const { addToast } = useToast();
  const [geste, setGeste] = useState<"autoriser" | "refuser" | null>(null);
  const [motif, setMotif] = useState("");
  const [resultat, setResultat] = useState<ResultatEmpreinte | null>(null);

  const rafraichir = () => {
    void qc.invalidateQueries({ queryKey: ["admin-empreintes"] });
    void qc.invalidateQueries({ queryKey: ["admin-empreintes-journal"] });
  };
  const echec = (e: unknown) => addToast({ title: "Action impossible", description: erreurServeur(e), variant: "error" });

  const decider = useMutation({
    mutationFn: () => deciderDemande({ id: d.id, autoriser: geste === "autoriser", motif: motif.trim() || undefined }),
    onSuccess: () => {
      addToast({ title: geste === "autoriser" ? "Vérification autorisée" : "Vérification refusée", variant: "success" });
      setGeste(null);
      setMotif("");
    },
    onError: echec,
    onSettled: rafraichir,
  });
  const lire = useMutation({ mutationFn: () => lireResultat(d.id), onSuccess: setResultat, onError: echec, onSettled: rafraichir });
  const rapport = useMutation({
    mutationFn: async () => {
      const r = await lireRapport(d.id);
      const { rapportPdf, telecharger } = await import("@/lib/rapport-empreinte-pdf");
      telecharger(await rapportPdf(r), `verification-empreinte-${d.id}.pdf`);
    },
    onError: echec,
    onSettled: rafraichir,
  });

  const { libelle, icone: Icone } = STATUT[d.statut];
  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row">
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-medium">Demande n° {d.id}</span>
              <span className="flex items-center gap-1 text-zinc-600 dark:text-zinc-300">
                <Icone className="h-4 w-4" /> {libelle}
              </span>
            </p>
            <p className="whitespace-pre-wrap text-sm">{d.motif}</p>
            <p className="text-xs text-zinc-500">
              Par {d.demandeur}, le {quand(d.creeLe)}.
              {d.decideur && d.decideLe ? ` Décision de ${d.decideur}, le ${quand(d.decideLe)}.` : ""}
              {d.statut === "en_attente" ? ` Sans réponse, elle expire le ${quand(d.expireLe)}.` : ""}
            </p>
            {d.motifRefus && <p className="text-sm">Motif du refus : {d.motifRefus}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap items-start gap-2">
            {d.peutDecider && (
              <>
                <Button size="sm" onClick={() => setGeste("autoriser")}>
                  Autoriser
                </Button>
                <Button size="sm" variant="outline" onClick={() => setGeste("refuser")}>
                  Refuser
                </Button>
              </>
            )}
            {d.peutConsulter && (
              <>
                <Button size="sm" variant="outline" disabled={lire.isPending} onClick={() => (resultat ? setResultat(null) : lire.mutate())}>
                  {lire.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Eye className="mr-1.5 h-4 w-4" />}
                  {resultat ? "Masquer" : "Voir le résultat"}
                </Button>
                <Button size="sm" variant="outline" disabled={rapport.isPending} onClick={() => rapport.mutate()}>
                  {rapport.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
                  Télécharger le rapport
                </Button>
              </>
            )}
          </div>
        </div>
        {d.statut === "en_attente" && d.deMoi && (
          <p className="text-sm text-zinc-500">Une autre personne doit autoriser votre demande.</p>
        )}
        {resultat && <Resultat r={resultat} />}
      </CardContent>

      <ConfirmDialog
        open={geste !== null}
        onOpenChange={(o) => !o && setGeste(null)}
        title={geste === "autoriser" ? "Autoriser cette vérification ?" : "Refuser cette vérification ?"}
        description={
          geste === "autoriser"
            ? "Vous et la personne qui demande verrez à qui la copie a été remise. Votre nom sera dans le rapport."
            : "Le résultat ne sera montré à personne."
        }
        confirmLabel={geste === "autoriser" ? "Autoriser" : "Refuser"}
        variant={geste === "refuser" ? "destructive" : "default"}
        pending={decider.isPending}
        onConfirm={() => decider.mutate()}
      >
        <p className="whitespace-pre-wrap text-sm">Motif donné : {d.motif}</p>
        {geste === "refuser" && (
          <div className="mt-3 space-y-1.5">
            <Label htmlFor={`refus-${d.id}`}>Motif du refus</Label>
            <Textarea id={`refus-${d.id}`} value={motif} maxLength={500} onChange={(e) => setMotif(e.target.value)} />
          </div>
        )}
      </ConfirmDialog>
    </Card>
  );
}

function Resultat({ r }: { r: ResultatEmpreinte }) {
  return (
    <div className="space-y-4 border-t border-zinc-200 pt-4 text-sm dark:border-zinc-800">
      <p className="font-medium">{LIBELLE_COMPARAISON[r.comparaison]}</p>
      {r.fichier && (
        <p className="break-all text-zinc-600 dark:text-zinc-300">
          Fichier : {r.fichier.nom}, {tailleLisible(r.fichier.taille)}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {(
          [
            ["Empreinte visible", r.resultat.visible, r.empreinteVisible],
            ["Empreinte cachée", r.resultat.cachee, r.empreinteCachee],
          ] as const
        ).map(([titre, trace, code]) =>
          trace ? (
            <section key={titre}>
              <h3 className="mb-2 font-medium">{titre}</h3>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                {lignesTrace(trace).map(([cle, valeur]) => (
                  <div key={cle} className="contents">
                    <dt className="text-zinc-500">{cle}</dt>
                    <dd className="min-w-0 break-words">{valeur}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : code ? (
            <p key={titre}>
              {titre} : {enBlocs(code)}
            </p>
          ) : null,
        )}
      </div>
      <p className="max-w-3xl text-zinc-600 dark:text-zinc-300">{r.reserve}</p>
    </div>
  );
}
