"use client";

/**
 * Enseignes — les demandes d'accès à l'API développeur (19/12/2026).
 *
 * Une enseigne créée depuis l'espace développeur reste EN ATTENTE : elle
 * n'écrit qu'au numéro de son propriétaire. On la valide ici, ou le superroot
 * de la plateforme partenaires la valide de son côté (même base). Le
 * propriétaire est prévenu par un message du compte officiel, avec le motif.
 */

import { useState } from "react";
import { CheckCircle2, Clock, PauseCircle, RefreshCw, Search, Store, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { FilterChips } from "@/components/billing/BillingPageHeader";
import { usePermissions } from "@/hooks/usePermissions";
import { useDecisionEnseigne, useEnseignes } from "@/hooks/useEnseignes";
import { fmtDateTime } from "@/lib/billing-labels";
import { cn } from "@/lib/utils";
import type { DecisionEnseigne, EnseigneRow, StatutEnseigne } from "@/lib/api/enseignes";

const LIBELLE: Record<StatutEnseigne, string> = {
  en_attente: "En attente",
  active: "Active",
  refusee: "Refusée",
  suspendue: "Suspendue",
};

// Le libellé et l'icône disent l'état ; la couleur ne fait que le souligner.
const CLASSE: Record<StatutEnseigne, string> = {
  en_attente: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  active: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  refusee: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
  suspendue: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
};

const ICONE: Record<StatutEnseigne, typeof Clock> = {
  en_attente: Clock,
  active: CheckCircle2,
  refusee: XCircle,
  suspendue: PauseCircle,
};

const VIDE: Record<StatutEnseigne | "toutes", string> = {
  en_attente: "Aucune demande en attente. La file est à jour.",
  active: "Aucune enseigne active.",
  refusee: "Aucune enseigne refusée.",
  suspendue: "Aucune enseigne suspendue.",
  toutes: "Aucune enseigne.",
};

/** Les décisions possibles depuis chaque état — les mêmes règles que le serveur. */
const DECISIONS_POSSIBLES: Record<StatutEnseigne, DecisionEnseigne[]> = {
  en_attente: ["valider", "refuser"],
  refusee: ["valider"],
  active: ["suspendre"],
  suspendue: ["reactiver"],
};

const DECISION: Record<
  DecisionEnseigne,
  { bouton: string; titre: string; description: string; motif: boolean; destructive: boolean; fait: string }
> = {
  valider: {
    bouton: "Valider",
    titre: "Valider l'enseigne",
    description: "Elle pourra écrire à tous les utilisateurs d'Alanya. Le propriétaire est prévenu par un message officiel.",
    motif: false,
    destructive: false,
    fait: "Enseigne validée",
  },
  refuser: {
    bouton: "Refuser",
    titre: "Refuser l'enseigne",
    description: "Elle ne pourra rien envoyer. Le propriétaire reçoit le motif et peut redemander la validation.",
    motif: true,
    destructive: true,
    fait: "Enseigne refusée",
  },
  suspendre: {
    bouton: "Suspendre",
    titre: "Suspendre l'enseigne",
    description: "Ses envois s'arrêtent tout de suite. Le propriétaire reçoit le motif.",
    motif: true,
    destructive: true,
    fait: "Enseigne suspendue",
  },
  reactiver: {
    bouton: "Réactiver",
    titre: "Réactiver l'enseigne",
    description: "Elle pourra de nouveau écrire à tous les utilisateurs. Le propriétaire est prévenu.",
    motif: false,
    destructive: false,
    fait: "Enseigne réactivée",
  },
};

const erreurServeur = (e: unknown) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ||
  (e instanceof Error ? e.message : undefined);

function PastilleEtat({ statut }: { statut: StatutEnseigne }) {
  const Icone = ICONE[statut];
  return (
    <Badge className={cn("gap-1 border-0", CLASSE[statut])}>
      <Icone className="h-3.5 w-3.5" aria-hidden />
      {LIBELLE[statut]}
    </Badge>
  );
}

export default function EnseignesPage() {
  const { can } = usePermissions();
  const { addToast } = useToast();
  const [statut, setStatut] = useState<StatutEnseigne | "toutes">("en_attente");
  const [saisie, setSaisie] = useState("");
  const [recherche, setRecherche] = useState("");
  const { data, isLoading, isFetching, isError, refetch } = useEnseignes(statut, recherche);
  const decider = useDecisionEnseigne();

  const [enCours, setEnCours] = useState<{ enseigne: EnseigneRow; decision: DecisionEnseigne } | null>(null);
  const [motif, setMotif] = useState("");
  const [motifManquant, setMotifManquant] = useState(false);

  if (!can("enseignes.read")) {
    return <p className="py-20 text-center text-sm text-zinc-500">Accès réservé à l&apos;équipe d&apos;administration.</p>;
  }

  const peutDecider = can("enseignes.decide");
  const n = (v?: number) => (v ? ` · ${v}` : "");
  const options: { value: StatutEnseigne | "toutes"; label: string }[] = [
    { value: "en_attente", label: `En attente${n(data?.parStatut.enAttente)}` },
    { value: "active", label: `Actives${n(data?.parStatut.active)}` },
    { value: "refusee", label: `Refusées${n(data?.parStatut.refusee)}` },
    { value: "suspendue", label: `Suspendues${n(data?.parStatut.suspendue)}` },
    { value: "toutes", label: "Toutes" },
  ];
  const lignes = data?.enseignes ?? [];

  const ouvrir = (enseigne: EnseigneRow, decision: DecisionEnseigne) => {
    setMotif("");
    setMotifManquant(false);
    setEnCours({ enseigne, decision });
  };

  const confirmer = () => {
    if (!enCours) return;
    const regle = DECISION[enCours.decision];
    if (regle.motif && motif.trim().length < 3) {
      setMotifManquant(true);
      return;
    }
    decider.mutate(
      { id: enCours.enseigne.id, decision: enCours.decision, motif: regle.motif ? motif.trim() : undefined },
      {
        onSuccess: () => {
          addToast({ title: `${regle.fait} : ${enCours.enseigne.nom}`, variant: "success" });
          setEnCours(null);
        },
        onError: (e) => addToast({ title: "Décision non enregistrée", description: erreurServeur(e), variant: "error" }),
      },
    );
  };

  const regle = enCours ? DECISION[enCours.decision] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Store className="h-6 w-6 text-indigo-500" />
            Enseignes
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Les demandes d&apos;accès à l&apos;API développeur. En attente, une enseigne n&apos;écrit qu&apos;à son
            propriétaire. Chaque décision est journalisée et annoncée au propriétaire.
          </p>
        </div>
        <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching} className="shrink-0" aria-label="Actualiser">
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
        </Button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterChips label="États des enseignes" options={options} value={statut} onChange={setStatut} />
        <form
          className="flex w-full gap-2 lg:w-80"
          onSubmit={(e) => {
            e.preventDefault();
            setRecherche(saisie);
          }}
        >
          <Input
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder="Nom, numéro, propriétaire, e-mail"
            aria-label="Rechercher une enseigne"
          />
          <Button type="submit" variant="outline" size="icon" aria-label="Rechercher">
            <Search className="h-4 w-4" />
          </Button>
        </form>
      </div>

      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          {isError ? (
            <div className="py-12 text-center">
              <p className="mb-3 text-sm text-red-500">
                Impossible de charger les enseignes. La migration 2026-12_enseignes_validation est-elle appliquée ?
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Réessayer
              </Button>
            </div>
          ) : isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : lignes.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-500">{recherche ? "Aucune enseigne ne correspond." : VIDE[statut]}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Enseigne</TableHead>
                  <TableHead>Propriétaire</TableHead>
                  <TableHead>Demandée le</TableHead>
                  <TableHead>Activité</TableHead>
                  <TableHead>État</TableHead>
                  {peutDecider && <TableHead className="text-right">Décision</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {lignes.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      <span className="block font-medium text-zinc-900 dark:text-zinc-100">{e.nom || "Sans nom"}</span>
                      <span className="block text-xs tabular-nums text-zinc-400">n° {e.numero}</span>
                      {e.numeroExistant && (
                        <span className="mt-1 inline-block rounded border border-zinc-300 px-1.5 py-0.5 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                          Numéro existant : lit ses discussions à deux
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className="block">{e.proprietaire.nom || `Compte ${e.proprietaire.numero}`}</span>
                      <span className="block text-xs text-zinc-400">
                        n° {e.proprietaire.numero}
                        {e.proprietaire.email ? ` · ${e.proprietaire.email}` : ""}
                      </span>
                      <span className="block text-xs text-zinc-500">
                        {e.proprietaire.entreprise ? `Entreprise : ${e.proprietaire.entreprise.nom}` : "Compte personnel"}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums text-zinc-500">{fmtDateTime(e.creeLe)}</TableCell>
                    <TableCell className="text-xs text-zinc-500">
                      <span className="block">
                        {e.clesActives} clé{e.clesActives > 1 ? "s" : ""} · webhook {e.webhook ? "réglé" : "aucun"}
                      </span>
                      <span className="block">{e.appels30j} appel{e.appels30j > 1 ? "s" : ""} en 30 jours</span>
                    </TableCell>
                    <TableCell>
                      <PastilleEtat statut={e.statut} />
                      {/* Une enseigne revenue en attente (redemande) n'a pas de décision en cours. */}
                      {e.statut !== "en_attente" && e.decideLe && e.decidePar && (
                        <span className="mt-0.5 block text-xs text-zinc-400">
                          par {e.decidePar}
                          {e.decideDepuis === "partenaires" ? " (plateforme partenaires)" : ""}, {fmtDateTime(e.decideLe)}
                        </span>
                      )}
                      {e.motif && (e.statut === "refusee" || e.statut === "suspendue") && (
                        <span className="mt-0.5 block max-w-xs text-xs text-zinc-500">Motif : {e.motif}</span>
                      )}
                    </TableCell>
                    {peutDecider && (
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {DECISIONS_POSSIBLES[e.statut].map((d) => (
                            <Button
                              key={d}
                              size="sm"
                              variant={DECISION[d].destructive ? "outline" : "default"}
                              onClick={() => ouvrir(e, d)}
                            >
                              {DECISION[d].bouton}
                            </Button>
                          ))}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={enCours !== null}
        onOpenChange={(o) => {
          if (!o) setEnCours(null);
        }}
        title={regle ? `${regle.titre} « ${enCours?.enseigne.nom} »` : ""}
        description={regle?.description}
        confirmLabel={regle?.bouton}
        variant={regle?.destructive ? "destructive" : "default"}
        pending={decider.isPending}
        onConfirm={confirmer}
      >
        {regle?.motif && (
          <div className="space-y-1.5">
            <label htmlFor="motif-enseigne" className="text-xs font-medium text-zinc-500">
              Motif <span className="font-normal">(envoyé au propriétaire, journalisé)</span>
            </label>
            <Textarea
              id="motif-enseigne"
              rows={3}
              maxLength={500}
              value={motif}
              onChange={(ev) => {
                setMotif(ev.target.value);
                if (motifManquant) setMotifManquant(false);
              }}
              aria-invalid={motifManquant}
              placeholder="Ex. : le nom de l'enseigne ne correspond à aucune activité connue"
            />
            {motifManquant && <p className="text-xs text-red-600 dark:text-red-400">Trois caractères au moins.</p>}
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
