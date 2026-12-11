"use client";

import { useMemo, useState } from "react";
import { PreviewEyeButton, PreviewPanel } from "@/components/preview/PreviewPanel";
import type { PreviewContent } from "@/components/preview/PreviewStage";
import type { PreviewLang } from "@/components/preview/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { useToast } from "@/components/ui/toast";
import { usePermissions } from "@/hooks/usePermissions";
import { useApplication, useEnregistrerFenetre, useFenetres, useSupprimerFenetre } from "@/hooks/useApplication";
import { aideFormat, ChoixVersion, formatVersionValide } from "@/components/versions/ChoixVersion";
import { CriteriaBuilder, criteriaToDrafts, draftToCriteria, type DraftCondition } from "@/components/broadcasts/CriteriaBuilder";
import { formatCriteriaSummary } from "@/lib/criteria-labels";
import type { ActionBouton, Fenetre, FenetreSaisie, Frequence, Plateforme } from "@/lib/api/application";
import { Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";

/**
 * LES FENÊTRES (09/12/2026).
 *
 * Une fenêtre s'ouvre au démarrage du site ou du téléphone, chez les comptes
 * visés : plateformes, plage de numéros de construction, et les critères des
 * annonces. « Une seule fois » : vue sur un appareil, elle ne revient plus ;
 * « à chaque démarrage » : tant qu'elle est active.
 *
 * Seules les applications qui envoient leur version savent l'afficher. Pour
 * les téléphones d'ancienne version, il reste les annonces.
 */

const NOMS: Record<Plateforme, string> = { android: "Android", ios: "iPhone", web: "Site web" };
const ACTIONS: Record<ActionBouton, string> = {
  fermer: "Fermer la fenêtre",
  lien: "Ouvrir un lien",
  mise_a_jour: "Mettre à jour l'application",
};

interface Brouillon {
  id?: number;
  titre: string;
  texte: string;
  boutonLibelle: string;
  boutonAction: ActionBouton;
  boutonLien: string;
  /** "" : pas de second bouton. */
  bouton2Action: ActionBouton | "";
  bouton2Libelle: string;
  bouton2Lien: string;
  plateformes: Plateforme[];
  buildMin: string;
  buildMax: string;
  criteres: DraftCondition[];
  debut: string;
  fin: string;
  frequence: Frequence;
  active: boolean;
}

const VIDE: Brouillon = {
  titre: "",
  texte: "",
  boutonLibelle: "",
  boutonAction: "fermer",
  boutonLien: "",
  bouton2Action: "",
  bouton2Libelle: "",
  bouton2Lien: "",
  plateformes: [],
  buildMin: "",
  buildMax: "",
  criteres: [],
  debut: "",
  fin: "",
  frequence: "une_fois",
  active: true,
};

/** `datetime-local` ↔ ISO, à l'heure de ce navigateur. */
function versLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
const versIso = (local: string) => (local ? new Date(local).toISOString() : null);

function depuisFenetre(f: Fenetre): Brouillon {
  return {
    id: f.id,
    titre: f.titre,
    texte: f.texte,
    boutonLibelle: f.boutonLibelle ?? "",
    boutonAction: f.boutonAction,
    boutonLien: f.boutonLien ?? "",
    bouton2Action: f.bouton2Action ?? "",
    bouton2Libelle: f.bouton2Libelle ?? "",
    bouton2Lien: f.bouton2Lien ?? "",
    plateformes: f.plateformes,
    buildMin: f.buildMin == null ? "" : String(f.buildMin),
    buildMax: f.buildMax == null ? "" : String(f.buildMax),
    criteres: criteriaToDrafts(f.criteres),
    debut: versLocal(f.debut),
    fin: versLocal(f.fin),
    frequence: f.frequence,
    active: f.active,
  };
}

function versSaisie(b: Brouillon): FenetreSaisie {
  const criteres = draftToCriteria(b.criteres);
  return {
    titre: b.titre.trim(),
    texte: b.texte.trim(),
    boutonLibelle: b.boutonLibelle.trim() || null,
    boutonAction: b.boutonAction,
    boutonLien: b.boutonAction === "lien" ? b.boutonLien.trim() || null : null,
    bouton2Action: b.bouton2Action || null,
    bouton2Libelle: b.bouton2Action ? b.bouton2Libelle.trim() || null : null,
    bouton2Lien: b.bouton2Action === "lien" ? b.bouton2Lien.trim() || null : null,
    plateformes: b.plateformes,
    buildMin: b.buildMin.trim() ? Number(b.buildMin) : null,
    buildMax: b.buildMax.trim() ? Number(b.buildMax) : null,
    criteres: criteres.conditions.length ? criteres : null,
    debut: versIso(b.debut),
    fin: versIso(b.fin),
    frequence: b.frequence,
    active: b.active,
  };
}

function erreurs(b: Brouillon): string[] {
  const e: string[] = [];
  if (!b.titre.trim()) e.push("Un titre est nécessaire.");
  if (!b.texte.trim()) e.push("Un texte est nécessaire.");
  if (b.boutonAction === "lien" && !/^https:\/\//.test(b.boutonLien.trim())) e.push("Le lien doit commencer par https://.");
  if (b.bouton2Action === "lien" && !/^https:\/\//.test(b.bouton2Lien.trim())) e.push("Le lien du second bouton doit commencer par https://.");
  if ((b.buildMin.trim() || b.buildMax.trim()) && b.plateformes.length !== 1) {
    e.push("Pour viser des versions, choisissez une seule plateforme.");
  } else if (b.plateformes.length === 1 && [b.buildMin, b.buildMax].some((v) => !formatVersionValide(b.plateformes[0], v))) {
    e.push(`Format de version refusé : ${aideFormat(b.plateformes[0])}.`);
  }
  if (b.buildMin.trim() && b.buildMax.trim() && Number(b.buildMin) > Number(b.buildMax)) e.push("La construction minimale dépasse la maximale.");
  if (b.debut && b.fin && new Date(b.debut) >= new Date(b.fin)) e.push("La fin doit suivre le début.");
  return e;
}

export default function FenetresPage() {
  const { data, isLoading, isError, refetch } = useFenetres();
  const { can } = usePermissions();
  const peutEcrire = can("broadcasts.send");
  const [edition, setEdition] = useState<Brouillon | null>(null);
  const [aSupprimer, setASupprimer] = useState<Fenetre | null>(null);
  const supprimer = useSupprimerFenetre();
  const { addToast } = useToast();

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Fenêtres</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Des messages qui s&apos;ouvrent au démarrage du site et du téléphone, ciblés par plateforme, version et
            critères. Les téléphones d&apos;ancienne version ne les affichent pas : écrivez-leur par une annonce.
          </p>
        </div>
        {peutEcrire && !edition && (
          <Button onClick={() => setEdition({ ...VIDE })}>
            <Plus className="mr-1.5 h-4 w-4" /> Nouvelle fenêtre
          </Button>
        )}
      </div>

      {edition && <Formulaire initial={edition} onFermer={() => setEdition(null)} />}

      {isLoading && <Skeleton className="h-40 w-full" />}
      {isError && <ErrorState onRetry={() => refetch()} message="Les fenêtres n'ont pas pu être récupérées." />}
      {data && data.length === 0 && !edition && (
        <p className="rounded-lg border border-dashed border-zinc-300 px-3 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
          Aucune fenêtre pour l&apos;instant.
        </p>
      )}
      <div className="space-y-3">
        {data?.map((f) => (
          <Card key={f.id}>
            <CardContent className="flex flex-wrap items-start justify-between gap-4 pt-5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{f.titre}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-xs ${
                      f.active ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"
                    }`}
                  >
                    {f.active ? "active" : "arrêtée"}
                  </span>
                </div>
                <p className="line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{f.texte}</p>
                <p className="text-xs text-zinc-500">
                  {f.plateformes.length ? f.plateformes.map((p) => NOMS[p]).join(", ") : "Toutes les plateformes"}
                  {f.buildMin != null || f.buildMax != null
                    ? ` · versions ${f.buildMin ?? "…"} à ${f.buildMax ?? "…"}`
                    : ""}
                  {" · "}
                  {formatCriteriaSummary(f.criteres)}
                  {" · "}
                  {f.frequence === "une_fois" ? "une seule fois" : "à chaque démarrage"}
                  {f.fin ? ` · jusqu'au ${new Date(f.fin).toLocaleDateString("fr-FR")}` : ""}
                  {` · vue par ${f.vues} compte(s)`}
                </p>
              </div>
              <div className="flex gap-1">
                <PreviewEyeButton content={apercuDe(f)} title="Aperçu de la fenêtre" />
              {peutEcrire && (
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label="Modifier" onClick={() => setEdition(depuisFenetre(f))}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Supprimer" onClick={() => setASupprimer(f)}>
                    <Trash2 className="h-4 w-4 text-zinc-400" />
                  </Button>
                </div>
              )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={!!aSupprimer}
        onOpenChange={(o) => !o && setASupprimer(null)}
        title="Supprimer cette fenêtre ?"
        description={aSupprimer ? `« ${aSupprimer.titre} » ne s'affichera plus.` : undefined}
        confirmLabel="Supprimer"
        variant="destructive"
        pending={supprimer.isPending}
        onConfirm={() =>
          aSupprimer &&
          supprimer.mutate(aSupprimer.id, {
            onSuccess: () => {
              addToast({ title: "Fenêtre supprimée", variant: "success" });
              setASupprimer(null);
            },
            onError: () => addToast({ title: "Suppression impossible", variant: "error" }),
          })
        }
      />
    </div>
  );
}

/**
 * Ce que l'aperçu montre (11/12/2026) : la fenêtre telle que le téléphone
 * l'affichera, avec un ou deux boutons.
 */
function apercuDe(b: { titre: string; texte: string; boutonLibelle: string | null; boutonAction: ActionBouton; bouton2Libelle?: string | null; bouton2Action?: ActionBouton | "" | null }): PreviewContent {
  return {
    mode: "fenetre",
    titre: b.titre,
    texte: b.texte,
    boutons: [
      { libelle: b.boutonLibelle || null, action: b.boutonAction },
      ...(b.bouton2Action ? [{ libelle: b.bouton2Libelle || null, action: b.bouton2Action }] : []),
    ],
  };
}

function Formulaire({ initial, onFermer }: { initial: Brouillon; onFermer: () => void }) {
  const [b, setB] = useState<Brouillon>(initial);
  const [langue, setLangue] = useState<PreviewLang>("fr");
  // Les versions connues, pour les listes de la plage de versions (11/12/2026).
  const connues = useApplication().data?.connues ?? [];
  const apercu = useMemo(() => apercuDe(b), [b]);
  const enregistrer = useEnregistrerFenetre();
  const { addToast } = useToast();
  const maj = (p: Partial<Brouillon>) => setB((x) => ({ ...x, ...p }));
  const fautes = erreurs(b);

  function valider() {
    enregistrer.mutate(
      { id: b.id, saisie: versSaisie(b) },
      {
        onSuccess: () => {
          addToast({ title: b.id ? "Fenêtre modifiée" : "Fenêtre créée", variant: "success" });
          onFermer();
        },
        onError: (e: unknown) => {
          const msg = (e as { response?: { data?: { error?: string | { message?: string } } } })?.response?.data?.error;
          addToast({ title: "Enregistrement impossible", description: typeof msg === "string" ? msg : msg?.message, variant: "error" });
        },
      },
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{b.id ? "Modifier la fenêtre" : "Nouvelle fenêtre"}</CardTitle>
          <CardDescription>Le texte s&apos;affiche tel quel ; un retour à la ligne crée un paragraphe.</CardDescription>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fermer" onClick={onFermer}>
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
        <div className="space-y-1.5">
          <Label>Titre</Label>
          <Input value={b.titre} maxLength={120} onChange={(e) => maj({ titre: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Texte</Label>
          <Textarea rows={4} maxLength={2000} value={b.texte} onChange={(e) => maj({ texte: e.target.value })} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Action du bouton</Label>
            <select
              className="h-10 w-full rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              value={b.boutonAction}
              onChange={(e) => maj({ boutonAction: e.target.value as ActionBouton })}
            >
              {(Object.keys(ACTIONS) as ActionBouton[]).map((a) => (
                <option key={a} value={a}>
                  {ACTIONS[a]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Libellé du bouton</Label>
            <Input
              value={b.boutonLibelle}
              maxLength={60}
              placeholder={b.boutonAction === "mise_a_jour" ? "Mettre à jour" : b.boutonAction === "lien" ? "En savoir plus" : "D'accord"}
              onChange={(e) => maj({ boutonLibelle: e.target.value })}
            />
          </div>
          {b.boutonAction === "lien" && (
            <div className="space-y-1.5">
              <Label>Lien (https)</Label>
              <Input value={b.boutonLien} placeholder="https://…" onChange={(e) => maj({ boutonLien: e.target.value })} />
            </div>
          )}
        </div>

        {/* Le second bouton, facultatif (11/12/2026). Les applications d'avant
            cette date n'affichent que le premier. */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Second bouton</Label>
            <select
              className="h-10 w-full rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              value={b.bouton2Action}
              onChange={(e) => maj({ bouton2Action: e.target.value as ActionBouton | "" })}
            >
              <option value="">Aucun</option>
              {(Object.keys(ACTIONS) as ActionBouton[]).map((a) => (
                <option key={a} value={a}>
                  {ACTIONS[a]}
                </option>
              ))}
            </select>
          </div>
          {b.bouton2Action && (
            <div className="space-y-1.5">
              <Label>Libellé du second bouton</Label>
              <Input
                value={b.bouton2Libelle}
                maxLength={60}
                placeholder={b.bouton2Action === "mise_a_jour" ? "Mettre à jour" : b.bouton2Action === "lien" ? "En savoir plus" : "Plus tard"}
                onChange={(e) => maj({ bouton2Libelle: e.target.value })}
              />
            </div>
          )}
          {b.bouton2Action === "lien" && (
            <div className="space-y-1.5">
              <Label>Lien du second bouton (https)</Label>
              <Input value={b.bouton2Lien} placeholder="https://…" onChange={(e) => maj({ bouton2Lien: e.target.value })} />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label>Plateformes (aucune cochée : toutes)</Label>
          <div className="flex flex-wrap gap-4">
            {(["android", "ios", "web"] as Plateforme[]).map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={b.plateformes.includes(p)}
                  onChange={(e) =>
                    maj({ plateformes: e.target.checked ? [...b.plateformes, p] : b.plateformes.filter((x) => x !== p) })
                  }
                />
                {NOMS[p]}
              </label>
            ))}
          </div>
        </div>

        {/*
         * LA PLAGE DE VERSIONS (11/12/2026) : choisie dans la liste des
         * versions connues, et pour UNE plateforme — Android compte 809, le
         * site 29 950 184 : une même plage n'a de sens que pour l'une.
         */}
        {b.plateformes.length === 1 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Version minimale — {NOMS[b.plateformes[0]]} (incluse)</Label>
              <ChoixVersion
                key={`min-${b.plateformes[0]}`}
                plateforme={b.plateformes[0]}
                valeur={b.buildMin}
                onChange={(v) => maj({ buildMin: v })}
                connues={connues}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Version maximale — {NOMS[b.plateformes[0]]} (incluse)</Label>
              <ChoixVersion
                key={`max-${b.plateformes[0]}`}
                plateforme={b.plateformes[0]}
                valeur={b.buildMax}
                onChange={(v) => maj({ buildMax: v })}
                connues={connues}
              />
            </div>
          </div>
        ) : (
          <p className="rounded-md border border-dashed border-zinc-300 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-700">
            Pour viser des versions précises, cochez une seule plateforme : la fenêtre s&apos;affiche alors seulement
            entre les versions choisies.
          </p>
        )}

        <div className="space-y-2">
          <Label>Comptes visés</Label>
          <CriteriaBuilder drafts={b.criteres} onChange={(criteres) => maj({ criteres })} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Début (facultatif)</Label>
            <Input type="datetime-local" value={b.debut} onChange={(e) => maj({ debut: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Fin (facultatif)</Label>
            <Input type="datetime-local" value={b.fin} onChange={(e) => maj({ fin: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Fréquence</Label>
            <select
              className="h-10 w-full rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              value={b.frequence}
              onChange={(e) => maj({ frequence: e.target.value as Frequence })}
            >
              <option value="une_fois">Une seule fois par compte</option>
              <option value="chaque_demarrage">À chaque démarrage</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={b.active} onCheckedChange={(active) => maj({ active })} aria-label="Fenêtre active" />
            {b.active ? "Active" : "Arrêtée"}
          </label>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onFermer}>
              Annuler
            </Button>
            <Button disabled={fautes.length > 0 || enregistrer.isPending} onClick={valider}>
              {enregistrer.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              Enregistrer
            </Button>
          </div>
        </div>
        {fautes.length > 0 && (b.titre || b.texte) && (
          <ul className="space-y-1 text-sm text-amber-700 dark:text-amber-400">
            {fautes.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
        </div>
        {/* L'aperçu, comme pour les messages de bienvenue (11/12/2026). */}
        <PreviewPanel
          content={apercu}
          lang={langue}
          onLangChange={setLangue}
          modalTitle="Aperçu de la fenêtre"
          className="self-start lg:sticky lg:top-4"
        />
      </CardContent>
    </Card>
  );
}
