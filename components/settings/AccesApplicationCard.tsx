"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { usePermissions } from "@/hooks/usePermissions";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { erreurServeur } from "@/lib/erreur-serveur";

type Cle = "inscriptionLibre" | "empreinteApplication";

const REGLAGES: { cle: Cle; titre: string; oui: string; non: string; confirmer: boolean; question: string; suite: string }[] = [
  {
    cle: "inscriptionLibre",
    titre: "Création de comptes",
    oui: "Ouverte : chacun peut créer son compte dans l'application et sur le site.",
    non: "Fermée : seuls les comptes créés par une organisation ou par la console s'ajoutent.",
    // On confirme le sens qui ferme une porte aux utilisateurs.
    confirmer: false,
    question: "Fermer la création de comptes ?",
    suite: "Plus personne ne pourra créer son compte dans l'application ou sur le site. Les comptes existants continuent de fonctionner.",
  },
  {
    cle: "empreinteApplication",
    titre: "Vérification d'empreinte dans l'application",
    oui: "Ouverte : elle se fait aussi depuis l'application et le site, sans seconde personne.",
    non: "Fermée : elle se fait seulement dans cette console, à deux personnes.",
    // Ici, c'est OUVRIR qui retire une protection.
    confirmer: true,
    question: "Rouvrir la vérification dans l'application ?",
    suite: "Une vérification faite dans l'application ne demande pas l'accord d'une seconde personne.",
  },
];

/** Ce qui s'ouvre et se ferme pour tous les utilisateurs (réunion du 30/12/2026). */
export function AccesApplicationCard() {
  const { data } = useSettings();
  const modifier = useUpdateSettings();
  const { can } = usePermissions();
  const { addToast } = useToast();
  const [aConfirmer, setAConfirmer] = useState<(typeof REGLAGES)[number] | null>(null);

  function appliquer(cle: Cle, valeur: boolean) {
    modifier.mutate(
      { [cle]: valeur },
      {
        onSuccess: () => addToast({ title: "Réglage enregistré", variant: "success" }),
        onError: (e) => addToast({ title: "Enregistrement impossible", description: erreurServeur(e), variant: "error" }),
        onSettled: () => setAConfirmer(null),
      },
    );
  }

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-indigo-600" />
          <CardTitle className="text-base">Accès des utilisateurs</CardTitle>
        </div>
        <CardDescription>Ce qui est ouvert dans l&apos;application et sur le site</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {REGLAGES.map((r) => {
          const actif = data?.[r.cle] ?? r.cle === "inscriptionLibre";
          return (
            <div key={r.cle} className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium" id={`reglage-${r.cle}`}>
                  {r.titre}
                </p>
                <p className="mt-0.5 text-sm text-zinc-500">{actif ? r.oui : r.non}</p>
              </div>
              <Switch
                aria-labelledby={`reglage-${r.cle}`}
                checked={actif}
                disabled={!data || !can("settings.write") || modifier.isPending}
                onCheckedChange={(v) => (v === r.confirmer ? setAConfirmer(r) : appliquer(r.cle, v))}
              />
            </div>
          );
        })}
      </CardContent>
      <ConfirmDialog
        open={aConfirmer !== null}
        onOpenChange={(o) => !o && setAConfirmer(null)}
        title={aConfirmer?.question ?? ""}
        description={aConfirmer?.suite}
        confirmLabel={aConfirmer?.confirmer ? "Rouvrir" : "Fermer"}
        variant="destructive"
        pending={modifier.isPending}
        onConfirm={() => aConfirmer && appliquer(aConfirmer.cle, aConfirmer.confirmer)}
      />
    </Card>
  );
}
