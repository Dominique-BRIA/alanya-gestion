"use client";

import { useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { useToast } from "@/components/ui/toast";
import { usePermissions } from "@/hooks/usePermissions";
import { useDeposerLogo, useLogos, useModifierLogo, useSupprimerLogo } from "@/hooks/useLogos";
import { reduireImage, urlImage, type LogoSite } from "@/lib/api/logos";
import { CalendarClock, Eye, EyeOff, Loader2, Trash2, Upload, X } from "lucide-react";

/**
 * LES LOGOS DU SITE (10/12/2026).
 *
 * Des logos de fête (Noël, Nouvel An, 20 mai…) que le SITE affiche à la place
 * du logo habituel : tout de suite, ou entre deux dates. Le téléphone n'est pas
 * concerné. L'image est réduite ici, avant l'envoi : chaque navigateur ne
 * télécharge que quelques dizaines de Ko, une seule fois.
 */

/** `datetime-local` ↔ ISO, à l'heure de ce navigateur. */
function versLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
const versIso = (local: string) => (local ? new Date(local).toISOString() : null);
const dateCourte = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const poids = (octets: number) => (octets < 1024 * 1024 ? `${Math.round(octets / 1024)} Ko` : `${(octets / 1024 / 1024).toFixed(1)} Mo`);

/** Ce que fait ce logo en ce moment, en mots. */
function etat(l: LogoSite, enVigueur: string | null): { texte: string; ton: "vert" | "bleu" | "gris" } {
  if (enVigueur === l.url) return { texte: "affiché en ce moment", ton: "vert" };
  if (l.actif) return { texte: "activé", ton: "vert" };
  if (l.debut) {
    const avenir = new Date(l.debut) > new Date();
    const fini = l.fin && new Date(l.fin) <= new Date();
    if (fini) return { texte: "période terminée", ton: "gris" };
    return { texte: avenir ? "programmé" : "programmé, remplacé par un autre", ton: "bleu" };
  }
  return { texte: "inactif", ton: "gris" };
}

const TONS = {
  vert: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  bleu: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  gris: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800",
};

export default function LogosPage() {
  const { data, isLoading, isError, refetch } = useLogos();
  const { can } = usePermissions();
  const peutEcrire = can("settings.write");
  const [aSupprimer, setASupprimer] = useState<LogoSite | null>(null);
  const supprimer = useSupprimerLogo();
  const { addToast } = useToast();

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Logos du site</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Des logos de fête que le site alanyavox.com affiche à la place du logo habituel : tout de suite, ou entre
          deux dates. L&apos;application mobile garde son logo.
        </p>
      </div>

      {data && (
        <Card>
          <CardContent className="flex items-center gap-4 pt-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-zinc-900">
              {data.enVigueur ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urlImage(data.enVigueur)} alt="" className="h-16 w-16 rounded-2xl" />
              ) : (
                <span className="text-xs text-zinc-400">habituel</span>
              )}
            </div>
            <div className="text-sm">
              <div className="font-medium text-zinc-900 dark:text-zinc-100">En ce moment sur le site</div>
              <div className="text-zinc-500">
                {data.enVigueur
                  ? `« ${data.logos.find((l) => l.url === data.enVigueur)?.nom ?? "logo de fête"} »`
                  : "Le logo habituel d'Alanya."}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {peutEcrire && <Depot />}

      {isLoading && <Skeleton className="h-40 w-full" />}
      {isError && <ErrorState onRetry={() => refetch()} message="Les logos n'ont pas pu être récupérés." />}
      {data && data.logos.length === 0 && (
        <p className="rounded-lg border border-dashed border-zinc-300 px-3 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
          Aucun logo de fête pour l&apos;instant.
        </p>
      )}
      <div className="space-y-3">
        {data?.logos.map((l) => (
          <LigneLogo key={l.id} logo={l} enVigueur={data.enVigueur} peutEcrire={peutEcrire} onSupprimer={() => setASupprimer(l)} />
        ))}
      </div>

      <ConfirmDialog
        open={!!aSupprimer}
        onOpenChange={(o) => !o && setASupprimer(null)}
        title="Supprimer ce logo ?"
        description={aSupprimer ? `« ${aSupprimer.nom} » sera effacé du serveur et ne s'affichera plus.` : undefined}
        confirmLabel="Supprimer"
        variant="destructive"
        pending={supprimer.isPending}
        onConfirm={() =>
          aSupprimer &&
          supprimer.mutate(aSupprimer.id, {
            onSuccess: () => {
              addToast({ title: "Logo supprimé", variant: "success" });
              setASupprimer(null);
            },
            onError: () => addToast({ title: "Suppression impossible", variant: "error" }),
          })
        }
      />
    </div>
  );
}

/** Ajouter un logo : choisir l'image, la voir réduite, la nommer, l'envoyer. */
function Depot() {
  const champ = useRef<HTMLInputElement>(null);
  const [nom, setNom] = useState("");
  const [image, setImage] = useState<{ blob: Blob; apercu: string; avant: number } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const deposer = useDeposerLogo();
  const { addToast } = useToast();

  async function choisir(f: File | undefined) {
    setErreur(null);
    if (!f) return;
    try {
      const blob = await reduireImage(f);
      if (image) URL.revokeObjectURL(image.apercu);
      setImage({ blob, apercu: URL.createObjectURL(blob), avant: f.size });
      if (!nom.trim()) setNom(f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").slice(0, 80));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Cette image n'a pas pu être lue.");
    }
  }

  function vider() {
    if (image) URL.revokeObjectURL(image.apercu);
    setImage(null);
    setNom("");
    if (champ.current) champ.current.value = "";
  }

  function envoyer() {
    if (!image || !nom.trim()) return;
    deposer.mutate(
      { image: image.blob, nom: nom.trim() },
      {
        onSuccess: () => {
          addToast({ title: "Logo ajouté", description: "Activez-le ou programmez-le ci-dessous.", variant: "success" });
          vider();
        },
        onError: () => addToast({ title: "Envoi impossible", variant: "error" }),
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Ajouter un logo</CardTitle>
        <CardDescription>
          Une image carrée, de préférence. Elle est réduite à 256 × 256 pixels avant l&apos;envoi.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="logo-fichier">Image</Label>
            <Input
              id="logo-fichier"
              ref={champ}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void choisir(e.target.files?.[0])}
            />
          </div>
          <div className="min-w-56 flex-1 space-y-1.5">
            <Label htmlFor="logo-nom">Nom</Label>
            <Input id="logo-nom" value={nom} maxLength={80} placeholder="Noël 2026" onChange={(e) => setNom(e.target.value)} />
          </div>
        </div>
        {erreur && <p className="text-sm text-red-600">{erreur}</p>}
        {image && (
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.apercu} alt="" className="h-20 w-20 rounded-[22%]" />
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {poids(image.avant)} → <strong>{poids(image.blob.size)}</strong> après réduction
            </p>
          </div>
        )}
        <div className="flex gap-2">
          <Button onClick={envoyer} disabled={!image || !nom.trim() || deposer.isPending}>
            {deposer.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Upload className="mr-1.5 h-4 w-4" />}
            Envoyer
          </Button>
          {image && (
            <Button variant="ghost" onClick={vider}>
              <X className="mr-1.5 h-4 w-4" /> Annuler
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function LigneLogo({
  logo,
  enVigueur,
  peutEcrire,
  onSupprimer,
}: {
  logo: LogoSite;
  enVigueur: string | null;
  peutEcrire: boolean;
  onSupprimer: () => void;
}) {
  const modifier = useModifierLogo();
  const { addToast } = useToast();
  const [programmation, setProgrammation] = useState<{ debut: string; fin: string } | null>(null);
  const e = etat(logo, enVigueur);

  function appliquer(patch: Partial<Pick<LogoSite, "actif" | "debut" | "fin">>, message: string) {
    modifier.mutate(
      { id: logo.id, patch },
      {
        onSuccess: () => {
          addToast({ title: message, variant: "success" });
          setProgrammation(null);
        },
        onError: (err: unknown) => {
          const m = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
          addToast({ title: "Modification impossible", description: m, variant: "error" });
        },
      },
    );
  }

  const fautes: string[] = [];
  if (programmation) {
    if (!programmation.debut) fautes.push("Indiquez une date de début.");
    if (programmation.debut && programmation.fin && new Date(programmation.fin) <= new Date(programmation.debut)) {
      fautes.push("La fin doit suivre le début.");
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urlImage(logo.url)} alt="" className="h-16 w-16 shrink-0 rounded-[22%] bg-zinc-900" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{logo.nom}</span>
              <span className={`rounded px-1.5 py-0.5 text-xs ${TONS[e.ton]}`}>{e.texte}</span>
            </div>
            <p className="text-xs text-zinc-500">
              {poids(logo.taille)}
              {logo.actif ? " · affiché sans date de fin" : ""}
              {!logo.actif && logo.debut ? ` · du ${dateCourte(logo.debut)}` : ""}
              {!logo.actif && logo.debut ? (logo.fin ? ` au ${dateCourte(logo.fin)}` : ", sans date de fin") : ""}
            </p>
          </div>
          {peutEcrire && (
            <div className="flex flex-wrap gap-1">
              {logo.actif ? (
                <Button variant="outline" size="sm" disabled={modifier.isPending} onClick={() => appliquer({ actif: false }, "Logo retiré du site")}>
                  <EyeOff className="mr-1.5 h-4 w-4" /> Retirer
                </Button>
              ) : (
                <Button size="sm" disabled={modifier.isPending} onClick={() => appliquer({ actif: true }, "Logo affiché sur le site")}>
                  <Eye className="mr-1.5 h-4 w-4" /> Afficher maintenant
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setProgrammation(programmation ? null : { debut: versLocal(logo.debut), fin: versLocal(logo.fin) })}
              >
                <CalendarClock className="mr-1.5 h-4 w-4" /> Programmer
              </Button>
              <Button variant="ghost" size="icon" aria-label="Supprimer" onClick={onSupprimer}>
                <Trash2 className="h-4 w-4 text-zinc-400" />
              </Button>
            </div>
          )}
        </div>

        {programmation && (
          <div className="space-y-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="flex flex-wrap gap-4">
              <div className="space-y-1.5">
                <Label htmlFor={`debut-${logo.id}`}>Début</Label>
                <Input
                  id={`debut-${logo.id}`}
                  type="datetime-local"
                  value={programmation.debut}
                  onChange={(ev) => setProgrammation({ ...programmation, debut: ev.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`fin-${logo.id}`}>Fin (facultative)</Label>
                <Input
                  id={`fin-${logo.id}`}
                  type="datetime-local"
                  value={programmation.fin}
                  onChange={(ev) => setProgrammation({ ...programmation, fin: ev.target.value })}
                />
              </div>
            </div>
            {logo.actif && (
              <p className="text-xs text-zinc-500">
                Ce logo est affiché sans date de fin : programmer le retire de l&apos;affichage immédiat.
              </p>
            )}
            {fautes.map((f) => (
              <p key={f} className="text-sm text-red-600">
                {f}
              </p>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={fautes.length > 0 || modifier.isPending}
                onClick={() =>
                  appliquer(
                    { actif: false, debut: versIso(programmation.debut), fin: versIso(programmation.fin) },
                    "Programmation enregistrée",
                  )
                }
              >
                Enregistrer
              </Button>
              {logo.debut && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={modifier.isPending}
                  onClick={() => appliquer({ debut: null, fin: null }, "Programmation retirée")}
                >
                  Retirer la programmation
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setProgrammation(null)}>
                Annuler
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
