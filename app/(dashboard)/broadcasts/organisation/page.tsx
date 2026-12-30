"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, FileText, Image as ImageIcon, Loader2, Send, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FileUpload } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { useRecipientEstimate } from "@/components/broadcasts/RecipientEstimate";
import { useCreateBroadcast, useEntreprises, useOfficialAccount, useUnites } from "@/hooks/useBroadcasts";
import { erreurServeur } from "@/lib/erreur-serveur";
import type { BroadcastCriteria } from "@/types";

const NATURES = [
  { valeur: 0, libelle: "Texte", icone: FileText },
  { valeur: 1, libelle: "Photo", icone: ImageIcon },
  { valeur: 2, libelle: "Vidéo", icone: Video },
];

/**
 * Écrire à une organisation (30/12/2026) : on la choisit, on coche ses unités
 * ou ses services, on écrit. Aucun critère à composer, une seule langue.
 */
export default function OrganisationBroadcastPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const { data: organisations, isLoading } = useEntreprises();
  const { data: officiel } = useOfficialAccount();
  const creer = useCreateBroadcast();

  const [recherche, setRecherche] = useState("");
  const [idCompany, setIdCompany] = useState<number | null>(null);
  const [unites, setUnites] = useState<number[]>([]);
  const [services, setServices] = useState<number[]>([]);
  const [nature, setNature] = useState(0);
  const [texte, setTexte] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [confirmer, setConfirmer] = useState(false);
  const [clientId] = useState(() => crypto.randomUUID());

  const { data: detail, isLoading: detailCharge } = useUnites(idCompany);
  const organisation = organisations?.find((o) => o.idCompany === idCompany);
  const visibles = (organisations ?? []).filter((o) =>
    o.libelle.toLocaleLowerCase("fr").includes(recherche.trim().toLocaleLowerCase("fr")),
  );

  const criteria = useMemo<BroadcastCriteria>(
    () => ({
      op: "and",
      conditions: [
        // 0 ne désigne aucune organisation : sans choix, personne n'est compté.
        { field: "idCompany", op: "eq", value: idCompany ?? 0 },
        ...(unites.length ? [{ field: "idAgence" as const, op: "in" as const, value: unites }] : []),
        ...(services.length ? [{ field: "idService" as const, op: "in" as const, value: services }] : []),
      ],
    }),
    [idCompany, unites, services],
  );
  const { count, loading } = useRecipientEstimate(criteria);

  function choisir(id: number) {
    setIdCompany(id);
    setUnites([]);
    setServices([]);
  }

  const manque = !officiel
    ? "Le compte officiel n'existe pas encore."
    : idCompany == null
      ? "Choisissez une organisation."
      : nature === 0 && !texte.trim()
        ? "Écrivez le message."
        : nature > 0 && !mediaUrl
          ? "Ajoutez le fichier à envoyer."
          : !loading && !count
            ? "Aucun compte ne correspond à ce choix."
            : null;

  function envoyer() {
    if (!officiel || count == null) return;
    creer.mutate(
      {
        senderId: officiel.alanyaID,
        content: texte.trim(),
        translations: texte.trim() ? { fr: texte.trim() } : {},
        type: nature,
        mediaUrl: nature > 0 ? mediaUrl : undefined,
        criteria,
        clientId,
        kind: 0,
        estimate: count,
        confirmedEstimate: count,
        singleLanguage: true,
      },
      {
        onSuccess: () => {
          addToast({
            title: "Envoyé à la validation",
            description: "Rien ne part tant qu'une autre personne n'a pas validé.",
            variant: "success",
          });
          router.push("/broadcasts");
        },
        onError: (e) => {
          setConfirmer(false);
          addToast({ title: "Envoi impossible", description: erreurServeur(e), variant: "error" });
        },
      },
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-start gap-3">
        <Link href="/broadcasts" aria-label="Retour aux diffusions" className="mt-1 rounded-md p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Écrire à une organisation</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Le message arrive de la part du compte officiel, aux personnes affectées dans l&apos;organisation.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Organisation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Chercher une organisation"
            aria-label="Chercher une organisation"
          />
          <div role="radiogroup" aria-label="Organisation" className="grid max-h-64 gap-2 overflow-auto sm:grid-cols-2">
            {visibles.map((o) => (
              <button
                key={o.idCompany}
                type="button"
                role="radio"
                aria-checked={o.idCompany === idCompany}
                onClick={() => choisir(o.idCompany)}
                className={`flex items-center gap-3 rounded-lg border p-3 text-left text-sm ${
                  o.idCompany === idCompany
                    ? "border-indigo-500 ring-1 ring-indigo-500"
                    : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                }`}
              >
                <Building2 className="h-4 w-4 shrink-0 text-zinc-500" />
                <span className="min-w-0 flex-1 truncate font-medium">{o.libelle}</span>
                <span className="shrink-0 text-xs text-zinc-500">{o.comptes} comptes</span>
              </button>
            ))}
          </div>
          {!isLoading && visibles.length === 0 && <p className="text-sm text-zinc-500">Aucune organisation.</p>}
        </CardContent>
      </Card>

      {organisation && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Destinataires dans {organisation.libelle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {detailCharge ? (
              <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
            ) : (
              <>
                <Choix titre="Unités" tous="Toutes les unités" items={detail?.unites ?? []} choisis={unites} onChange={setUnites} />
                <Choix titre="Services" tous="Tous les services" items={detail?.services ?? []} choisis={services} onChange={setServices} />
              </>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Message</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div role="radiogroup" aria-label="Nature du message" className="flex flex-wrap gap-2">
            {NATURES.map(({ valeur, libelle, icone: Icone }) => (
              <Button
                key={valeur}
                type="button"
                role="radio"
                aria-checked={nature === valeur}
                variant={nature === valeur ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setNature(valeur);
                  setMediaUrl("");
                }}
              >
                <Icone className="mr-1.5 h-4 w-4" /> {libelle}
              </Button>
            ))}
          </div>
          {nature > 0 && (
            <FileUpload
              key={nature}
              accept={nature === 1 ? "image/*" : "video/*"}
              onUploadComplete={(url) => setMediaUrl(url)}
              disabled={creer.isPending}
            />
          )}
          <div className="space-y-1.5">
            <Label htmlFor="texte">{nature === 0 ? "Texte" : "Légende (facultative)"}</Label>
            <Textarea id="texte" rows={6} value={texte} onChange={(e) => setTexte(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-zinc-600 dark:text-zinc-300" aria-live="polite">
          {manque ?? (loading ? "Calcul des destinataires…" : `${(count ?? 0).toLocaleString("fr-FR")} destinataires`)}
        </p>
        <Button disabled={!!manque || loading || creer.isPending} onClick={() => setConfirmer(true)}>
          <Send className="mr-2 h-4 w-4" /> Envoyer à la validation
        </Button>
      </div>

      <ConfirmDialog
        open={confirmer}
        onOpenChange={setConfirmer}
        title="Envoyer à la validation ?"
        description={`${(count ?? 0).toLocaleString("fr-FR")} destinataires dans ${organisation?.libelle ?? "l'organisation"}. Une autre personne devra valider avant le départ.`}
        confirmLabel="Envoyer à la validation"
        pending={creer.isPending}
        onConfirm={envoyer}
      />
    </div>
  );
}

function Choix({
  titre,
  tous,
  items,
  choisis,
  onChange,
}: {
  titre: string;
  tous: string;
  items: { id: number; libelle: string; comptes: number }[];
  choisis: number[];
  onChange: (v: number[]) => void;
}) {
  if (items.length === 0) return <p className="text-sm text-zinc-500">{titre} : aucun enregistré.</p>;
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{titre}</legend>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={choisis.length === 0} onChange={() => onChange([])} className="h-4 w-4" />
        {tous}
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((i) => (
          <label key={i.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={choisis.includes(i.id)}
              onChange={(e) => onChange(e.target.checked ? [...choisis, i.id] : choisis.filter((c) => c !== i.id))}
              className="h-4 w-4"
            />
            <span className="min-w-0 flex-1 truncate">{i.libelle}</span>
            <span className="text-xs text-zinc-500">{i.comptes} comptes</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
