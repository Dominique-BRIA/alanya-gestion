"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useDeveloperSettings, useUpdateDeveloperSettings } from "@/hooks/useDeveloperSettings";
import type { ReglagesDeveloppeur } from "@/lib/api/developer-settings";
import { Code2, Loader2, Save } from "lucide-react";

/**
 * L'espace développeur (07/11/2026) : combien d'enseignes une personne peut
 * créer depuis alanyavox.com/developer.
 *
 * Une enseigne est un compte à part (son nom, son numéro Alanya) au nom duquel
 * l'API envoie les messages ; ses clés lui sont rattachées. 0 ferme la
 * création, sans toucher aux enseignes existantes.
 *
 * Depuis le 30/12/2026, une enseigne peut aussi écrire avec le numéro que la
 * personne a déjà : les deux façons s'ouvrent et se ferment séparément.
 *
 * La gestion complète des comptes développeur viendra plus tard ici.
 */
export function DeveloppeurCard({ canEdit }: { canEdit: boolean }) {
  const { data, isLoading, isError } = useDeveloperSettings();
  const update = useUpdateDeveloperSettings();
  const { addToast } = useToast();
  const [valeur, setValeur] = useState("");
  const [jours, setJours] = useState("");

  useEffect(() => {
    if (!data) return;
    setValeur(String(data.enseignesParPersonne));
    setJours(String(data.joursNonRecus));
  }, [data]);

  const nombre = Number(valeur);
  const valide = valeur.trim() !== "" && Number.isInteger(nombre) && nombre >= 0 && nombre <= (data?.maximum ?? 100);
  const modifie = !!data && valide && nombre !== data.enseignesParPersonne;

  const nbJours = Number(jours);
  const joursValides =
    jours.trim() !== "" && Number.isInteger(nbJours) && nbJours >= 1 && nbJours <= (data?.joursNonRecusMax ?? 30);
  const joursModifies = !!data && joursValides && nbJours !== data.joursNonRecus;

  function changer(changements: Partial<ReglagesDeveloppeur>, titre: string, description: string) {
    update.mutate(changements, {
      onSuccess: () => addToast({ title: titre, description, variant: "success" }),
      onError: () => addToast({ title: "Échec", description: "Action réservée au super-admin", variant: "error" }),
    });
  }

  function enregistrer() {
    if (!modifie) return;
    changer(
      { enseignesParPersonne: nombre },
      nombre === 0 ? "Création d'enseignes fermée" : `${nombre} enseigne${nombre > 1 ? "s" : ""} par personne`,
      "Effet immédiat sur les créations suivantes.",
    );
  }

  function enregistrerJours() {
    if (!joursModifies) return;
    changer({ joursNonRecus: nbJours }, `Messages gardés ${nbJours} jour${nbJours > 1 ? "s" : ""}`, "Vaut pour les prochains messages.");
  }

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-indigo-600" />
          <CardTitle className="text-base">Espace développeur</CardTitle>
        </div>
        <CardDescription>Enseignes que chaque personne peut créer pour utiliser l&apos;API</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : isError || !data ? (
          <p className="text-sm text-red-600 dark:text-red-400">Réglage indisponible : l&apos;état n&apos;a pas pu être chargé.</p>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="enseignesParPersonne">Nombre d&apos;enseignes par personne</Label>
              <div className="flex gap-2">
                <Input
                  id="enseignesParPersonne"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={data.maximum}
                  step={1}
                  value={valeur}
                  onChange={(e) => setValeur(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && enregistrer()}
                  disabled={!canEdit || update.isPending}
                  className="w-28"
                />
                <Button
                  onClick={enregistrer}
                  disabled={!canEdit || !modifie || update.isPending}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span className="ml-2">Enregistrer</span>
                </Button>
              </div>
              {!valide && <p className="text-xs text-red-600">Un nombre entier entre 0 et {data.maximum}.</p>}
              <p className="text-xs text-zinc-500">
                0 ferme la création de nouvelles enseignes ; celles qui existent continuent de fonctionner.
              </p>
            </div>

            <div className="space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor="nouveauNumero">Nouveau numéro</Label>
                  <p className="text-xs text-zinc-500">L&apos;enseigne reçoit son propre numéro Alanya.</p>
                </div>
                <Switch
                  id="nouveauNumero"
                  checked={data.nouveauNumero}
                  disabled={!canEdit || update.isPending}
                  onCheckedChange={(v) =>
                    changer(
                      { nouveauNumero: v },
                      v ? "Nouveau numéro : ouvert" : "Nouveau numéro : fermé",
                      "Les enseignes existantes ne changent pas.",
                    )
                  }
                />
              </div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor="numeroExistant">Numéro existant</Label>
                  <p className="text-xs text-zinc-500">
                    La personne relie son propre numéro. Son logiciel lit alors ses discussions à deux, et ses
                    correspondants en sont prévenus.
                  </p>
                  {!data.numeroExistantPret && (
                    <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                      Pas encore disponible : la clé de protection manque sur le serveur.
                    </p>
                  )}
                </div>
                <Switch
                  id="numeroExistant"
                  checked={data.numeroExistant}
                  disabled={!canEdit || update.isPending}
                  onCheckedChange={(v) =>
                    changer(
                      { numeroExistant: v },
                      v ? "Numéro existant : ouvert" : "Numéro existant : fermé",
                      "Les numéros déjà reliés continuent. Suspendez-les dans « Enseignes » pour les arrêter.",
                    )
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="joursNonRecus">Jours de garde d&apos;un message non reçu par le logiciel</Label>
                <div className="flex gap-2">
                  <Input
                    id="joursNonRecus"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={data.joursNonRecusMax}
                    step={1}
                    value={jours}
                    onChange={(e) => setJours(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && enregistrerJours()}
                    disabled={!canEdit || update.isPending}
                    className="w-28"
                  />
                  <Button variant="outline" onClick={enregistrerJours} disabled={!canEdit || !joursModifies || update.isPending}>
                    Enregistrer
                  </Button>
                </div>
                {!joursValides && <p className="text-xs text-red-600">Un nombre entier entre 1 et {data.joursNonRecusMax}.</p>}
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-900">
                <dt className="text-xs text-zinc-500">Enseignes</dt>
                <dd className="text-lg font-semibold">{data.enseignes}</dd>
              </div>
              <div className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-900">
                <dt className="text-xs text-zinc-500">Personnes</dt>
                <dd className="text-lg font-semibold">{data.personnes}</dd>
              </div>
              <div className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-900">
                <dt className="text-xs text-zinc-500">À la limite</dt>
                <dd className="text-lg font-semibold">{data.personnesALaLimite}</dd>
              </div>
            </dl>

            {data.modifiePar && (
              <p className="text-xs text-zinc-500">Dernière modification : {data.modifiePar}.</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
