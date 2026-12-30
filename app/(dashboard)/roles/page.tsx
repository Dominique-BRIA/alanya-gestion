"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useAdminProfile } from "@/hooks/useAdminProfile";
import { usePermissions } from "@/hooks/usePermissions";
import { ecrireFonctions, fetchFonctions, type CompteConsole, type Fonction } from "@/lib/api/fonctions";
import { erreurServeur } from "@/lib/erreur-serveur";

const FONCTIONS: { code: Fonction; libelle: string; detail: string }[] = [
  { code: "empreintes.demander", libelle: "Demander une vérification d'empreinte", detail: "Dépose le code ou le fichier et donne le motif." },
  { code: "empreintes.autoriser", libelle: "Autoriser une vérification d'empreinte", detail: "Accepte ou refuse la demande d'une autre personne." },
  { code: "diffusions.valider", libelle: "Valider les diffusions", detail: "Laisse partir, ou refuse, la diffusion écrite par une autre personne." },
  { code: "deplacements.suivre", libelle: "Suivre une personne en direct", detail: "Voit sur la carte une personne qui l'a accepté, et imprime son trajet." },
  { code: "acces.limite", libelle: "Accès limité à ces fonctions", detail: "Le compte ne voit rien d'autre dans la console." },
];

export default function RolesPage() {
  const { can, isLoading } = usePermissions();
  const permis = can("fonctions.write");
  const { data: comptes, error } = useQuery({ queryKey: ["admin-fonctions"], queryFn: fetchFonctions, enabled: permis });

  if (isLoading) return null;
  if (!permis) return <p className="text-sm text-zinc-500">Cette page est réservée au super-administrateur.</p>;

  const manquantes = comptes
    ? FONCTIONS.filter((f) => f.code !== "acces.limite" && !comptes.some((c) => c.fonctions.includes(f.code)))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <KeyRound className="h-6 w-6 text-zinc-500" /> Fonctions
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          Ces fonctions demandent toujours deux personnes différentes. Personne ne peut se les donner à soi-même, pas même
          un super-administrateur.
        </p>
      </div>

      {error && <p className="text-sm text-red-700 dark:text-red-300">{erreurServeur(error)}</p>}
      {manquantes.length > 0 && (
        <div className="flex gap-3 rounded-lg border border-amber-300 p-4 text-sm dark:border-amber-800">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium">Aucun compte n&apos;a encore ces fonctions :</p>
            <ul className="mt-1 list-disc pl-5">
              {manquantes.map((f) => (
                <li key={f.code}>{f.libelle}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {!comptes && !error && <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />}
      <div className="space-y-4">{comptes?.map((c) => <Compte key={`${c.id}-${c.fonctions.join()}`} compte={c} />)}</div>
    </div>
  );
}

function Compte({ compte }: { compte: CompteConsole }) {
  const qc = useQueryClient();
  const { addToast } = useToast();
  const { data: profil } = useAdminProfile();
  const [choix, setChoix] = useState<Fonction[]>(compte.fonctions);
  const deMoi = profil?.alanyaID === compte.id;
  const change = [...choix].sort().join() !== [...compte.fonctions].sort().join();
  const enregistrer = useMutation({
    mutationFn: ecrireFonctions,
    onSuccess: () => {
      addToast({ title: "Fonctions enregistrées", variant: "success" });
      void qc.invalidateQueries({ queryKey: ["admin-fonctions"] });
    },
    onError: (e) => addToast({ title: "Enregistrement impossible", description: erreurServeur(e), variant: "error" }),
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          {compte.nom} <span className="font-normal text-zinc-500">{compte.numero}</span>
        </CardTitle>
        <p className="text-sm text-zinc-500">
          {compte.role >= 2 ? "Super-administrateur" : "Administrateur"}
          {compte.email ? `, ${compte.email}` : ""}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {FONCTIONS.map((f) => (
            <label key={f.code} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4"
                disabled={deMoi || enregistrer.isPending}
                checked={choix.includes(f.code)}
                onChange={(e) => setChoix(e.target.checked ? [...choix, f.code] : choix.filter((x) => x !== f.code))}
              />
              <span>
                <span className="font-medium">{f.libelle}</span>
                <span className="block text-xs text-zinc-500">{f.detail}</span>
              </span>
            </label>
          ))}
        </div>
        {deMoi ? (
          <p className="text-sm text-zinc-500">C&apos;est votre compte : un autre super-administrateur doit changer vos fonctions.</p>
        ) : (
          <Button size="sm" disabled={!change || enregistrer.isPending} onClick={() => enregistrer.mutate({ id: compte.id, fonctions: choix })}>
            Enregistrer
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
