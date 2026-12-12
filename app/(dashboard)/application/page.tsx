"use client";

import { useEffect, useRef, useState } from "react";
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
import { useApplication, useComptesSurVersion, useUpdateReglagesApplication, useUploadApk } from "@/hooks/useApplication";
import type { Plateforme, ReglagesApplication, StatPlateforme, VersionConnue } from "@/lib/api/application";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChoixVersion, formatVersionValide } from "@/components/versions/ChoixVersion";
import { ExternalLink, Loader2, Save, Smartphone, Upload, Users } from "lucide-react";
import { PreviewPanel } from "@/components/preview/PreviewPanel";
import type { PreviewLang } from "@/components/preview/types";

/**
 * LA PAGE « APPLICATION » (09/12/2026).
 *
 * Les versions en service, la mise à jour (version minimale, refus des
 * applications sans version, Play Store) et l'APK que sert la page publique
 * de téléchargement. Les fenêtres ont leur page (`/fenetres`).
 */

const NOMS: Record<Plateforme, string> = { android: "Android", ios: "iPhone", web: "Site web" };

function taille(octets: number) {
  return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}

function dateCourte(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

/** Le build du site est la minute de construction : on l'affiche en date. */
export default function ApplicationPage() {
  const { data, isLoading, isError, refetch } = useApplication();
  const { can } = usePermissions();
  const peutModifier = can("settings.write");

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="p-6">
        <ErrorState onRetry={() => refetch()} message="L'état de l'application n'a pas pu être récupéré." />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Application</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Les versions en service, la mise à jour des téléphones et le fichier à télécharger.
        </p>
      </div>
      <Versions
        stats={data.statistiques ?? []}
        jours={data.versions.jours}
        sansVersion={data.versions.androidSansVersion}
      />
      <MiseAJour reglages={data.reglages} peutModifier={peutModifier} connues={data.connues ?? []} />
      <Telechargement apk={data.apk} lien={data.lienTelechargement} peutModifier={peutModifier} />
    </div>
  );
}

/**
 * LES VERSIONS EN SERVICE (11/12/2026) : par plateforme, la part de chaque
 * version, la part à jour, et — d'un clic — les comptes qui l'utilisent.
 */
function Versions({ stats, jours, sansVersion }: { stats: StatPlateforme[]; jours: number; sansVersion: number }) {
  const [vue, setVue] = useState<{ p: Plateforme; build: number; libelle: string } | null>(null);
  const [page, setPage] = useState(1);
  const comptes = useComptesSurVersion(vue?.p ?? null, vue?.build ?? null, page);
  const avecDonnees = stats.filter((s) => s.appareils > 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Versions en service</CardTitle>
        <CardDescription>
          Appareils vus ces {jours} derniers jours : la dernière version connue de chacun. Une application d&apos;avant
          le suivi des versions n&apos;apparaît pas ici.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <b>{sansVersion}</b> compte(s) actif(s) avec un téléphone Android d&apos;ancienne version (aucune version
          envoyée). Ils ne voient ni les fenêtres ni l&apos;écran de mise à jour : écrivez-leur par une annonce, critère
          « Android, ancienne version ».
        </div>
        {avecDonnees.length === 0 && <p className="text-sm text-zinc-500">Aucune application n&apos;a encore envoyé sa version.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.plateforme} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="text-xs text-zinc-500">{NOMS[s.plateforme]}</p>
              <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {s.appareils} appareil{s.appareils > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-zinc-500">
                {s.comptes} compte{s.comptes > 1 ? "s" : ""}
                {s.appareils > 0 ? ` · ${s.aJour} % sur la dernière version` : ""}
              </p>
            </div>
          ))}
        </div>
        {avecDonnees.map((s) => (
          <div key={s.plateforme}>
            <h3 className="mb-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">{NOMS[s.plateforme]}</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-zinc-500">
                  <th className="py-1 font-medium">Version</th>
                  <th className="py-1 font-medium">Part</th>
                  <th className="py-1 font-medium">Appareils</th>
                  <th className="py-1 font-medium">Comptes</th>
                  <th className="py-1 font-medium">Dernière utilisation</th>
                  <th className="py-1" />
                </tr>
              </thead>
              <tbody>
                {s.versions.map((v) => (
                  <tr key={`${s.plateforme}-${v.build}`} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="py-1.5">
                      {v.libelle}
                      {v.build === s.derniere && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">la plus récente</span>}
                      {v.publiee && <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">publiée</span>}
                    </td>
                    <td className="py-1.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded bg-zinc-100 dark:bg-zinc-800">
                          <div className="h-full bg-indigo-500" style={{ width: `${v.part}%` }} />
                        </div>
                        <span className="text-xs text-zinc-500">{v.part} %</span>
                      </div>
                    </td>
                    <td className="py-1.5">{v.appareils}</td>
                    <td className="py-1.5">{v.comptes}</td>
                    <td className="py-1.5 text-xs text-zinc-500">
                      {v.dernierVu ? new Date(v.dernierVu).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—"}
                    </td>
                    <td className="py-1.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setPage(1);
                          setVue({ p: s.plateforme, build: v.build, libelle: v.libelle });
                        }}
                      >
                        <Users className="mr-1 h-4 w-4" /> Voir les comptes
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        <Dialog open={vue != null} onOpenChange={(o) => !o && setVue(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{vue ? `${NOMS[vue.p]} · ${vue.libelle}` : ""}</DialogTitle>
              <DialogDescription>
                {comptes.data ? `${comptes.data.total} appareil(s) sur cette version, les plus récents d'abord.` : "Chargement…"}
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-zinc-500">
                    <th className="py-1 font-medium">Compte</th>
                    <th className="py-1 font-medium">Numéro</th>
                    <th className="py-1 font-medium">Vu le</th>
                  </tr>
                </thead>
                <tbody>
                  {comptes.data?.comptes.map((c) => (
                    <tr key={`${c.id}-${c.vuLe}`} className="border-t border-zinc-100 dark:border-zinc-800">
                      <td className="py-1.5">
                        <Link href={`/users/${c.id}`} className="text-indigo-600 hover:underline dark:text-indigo-400">
                          {c.nom}
                        </Link>
                      </td>
                      <td className="py-1.5 font-mono text-xs">{c.numero}</td>
                      <td className="py-1.5 text-xs text-zinc-500">
                        {new Date(c.vuLe).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {comptes.data && comptes.data.pages > 1 && (
              <div className="flex items-center justify-end gap-2 text-sm">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((x) => x - 1)}>
                  Précédents
                </Button>
                <span className="text-zinc-500">
                  {page} / {comptes.data.pages}
                </span>
                <Button variant="outline" size="sm" disabled={page >= comptes.data.pages} onClick={() => setPage((x) => x + 1)}>
                  Suivants
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

const enTexte = (n: number | null) => (n == null ? "" : String(n));
const enNombre = (t: string) => (t.trim() === "" ? null : Number(t.trim()));

function MiseAJour({ reglages, peutModifier, connues }: { reglages: ReglagesApplication; peutModifier: boolean; connues: VersionConnue[] }) {
  const { addToast } = useToast();
  const maj = useUpdateReglagesApplication();
  const [android, setAndroid] = useState(enTexte(reglages.buildMinAndroid));
  const [ios, setIos] = useState(enTexte(reglages.buildMinIos));
  const [web, setWeb] = useState(enTexte(reglages.buildMinWeb));
  const [playStore, setPlayStore] = useState(reglages.lienPlayStore ?? "");
  const [appStore, setAppStore] = useState(reglages.lienAppStore ?? "");
  const [message, setMessage] = useState(reglages.messageMiseAJour ?? "");
  const [comptesTest, setComptesTest] = useState((reglages.comptesTest ?? []).join(", "));
  const [confirmerRefus, setConfirmerRefus] = useState(false);
  const [langue, setLangue] = useState<PreviewLang>("fr");

  useEffect(() => {
    setAndroid(enTexte(reglages.buildMinAndroid));
    setIos(enTexte(reglages.buildMinIos));
    setWeb(enTexte(reglages.buildMinWeb));
    setPlayStore(reglages.lienPlayStore ?? "");
    setAppStore(reglages.lienAppStore ?? "");
    setMessage(reglages.messageMiseAJour ?? "");
    setComptesTest((reglages.comptesTest ?? []).join(", "));
  }, [reglages]);

  // Séparés par une virgule ou un retour à la ligne ; un numéro s'écrit
  // volontiers avec des espaces (« 1 010 101 003 »).
  const numerosTest = comptesTest.split(/[,;\n]/).map((n) => n.replace(/\D/g, "")).filter(Boolean);

  const invalide =
    !formatVersionValide("android", android) || !formatVersionValide("ios", ios) || !formatVersionValide("web", web);
  const modifie =
    android !== enTexte(reglages.buildMinAndroid) ||
    ios !== enTexte(reglages.buildMinIos) ||
    web !== enTexte(reglages.buildMinWeb) ||
    playStore !== (reglages.lienPlayStore ?? "") ||
    appStore !== (reglages.lienAppStore ?? "") ||
    message !== (reglages.messageMiseAJour ?? "") ||
    numerosTest.join() !== (reglages.comptesTest ?? []).join();

  function enregistrer(payload: Partial<ReglagesApplication>, succes = "Enregistré") {
    maj.mutate(payload, {
      onSuccess: () => addToast({ title: succes, variant: "success" }),
      onError: () => addToast({ title: "Échec", description: "Enregistrement impossible (lien https ? super-admin ?)", variant: "error" }),
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mise à jour</CardTitle>
        <CardDescription>
          Sous la version minimale, l&apos;application affiche un écran bloquant « Mettre à jour ». Laisser vide :
          aucun minimum. Le site se recharge simplement de lui-même.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {(
            [
              ["android", android, setAndroid],
              ["ios", ios, setIos],
              ["web", web, setWeb],
            ] as const
          ).map(([p, valeur, changer]) => (
            <div key={p} className="space-y-1.5">
              <Label>Version minimale — {NOMS[p]}</Label>
              {/* Une liste des versions connues (11/12/2026), plus « Autre numéro… » vérifié. */}
              <ChoixVersion
                plateforme={p}
                valeur={valeur}
                onChange={changer}
                connues={connues}
                disabled={!peutModifier}
                vide="aucune (pas de minimum)"
              />
            </div>
          ))}
        </div>
        <div className="space-y-1.5">
          <Label>Lien de la fiche Play Store</Label>
          <Input
            placeholder="https://play.google.com/store/apps/details?id=…"
            value={playStore}
            disabled={!peutModifier}
            onChange={(e) => setPlayStore(e.target.value)}
          />
          <p className="text-xs text-zinc-500">Vide tant que l&apos;application n&apos;est pas publiée : sur la page de téléchargement, le bouton Play Store annonce alors qu&apos;elle y arrive bientôt.</p>
        </div>
        {/* La version iPhone (11/12/2026) : un iPhone n'installe pas d'APK. */}
        <div className="space-y-1.5">
          <Label>Lien de la fiche App Store</Label>
          <Input
            placeholder="https://apps.apple.com/app/…"
            value={appStore}
            disabled={!peutModifier}
            onChange={(e) => setAppStore(e.target.value)}
          />
          <p className="text-xs text-zinc-500">Vide tant que la version iPhone n&apos;est pas publiée : les iPhone ne voient alors ni proposition de mise à jour ni bouton, seulement l&apos;écran bloquant si la version minimale iPhone est dépassée.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Texte de l&apos;écran de mise à jour</Label>
          <Textarea
            rows={3}
            maxLength={500}
            placeholder="Une nouvelle version d'Alanya Work est disponible. Installez-la pour continuer."
            value={message}
            disabled={!peutModifier}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        {/* Les comptes remis à Google pour examiner l'application (12/12/2026). */}
        <div className="space-y-1.5">
          <Label>Comptes de test</Label>
          <Input
            placeholder="Numéros Alanya, séparés par une virgule"
            value={comptesTest}
            disabled={!peutModifier}
            onChange={(e) => setComptesTest(e.target.value)}
          />
          <p className="text-xs text-zinc-500">
            Ces comptes s&apos;ouvrent sur plusieurs téléphones en même temps : la règle « un compte, un téléphone » ne
            s&apos;applique pas à eux. Réservé aux comptes confiés à ceux qui examinent l&apos;application. 10 au plus.
          </p>
        </div>
        {peutModifier && (
          <div className="flex justify-end">
            <Button
              disabled={!modifie || invalide || maj.isPending}
              onClick={() =>
                enregistrer({
                  buildMinAndroid: enNombre(android),
                  buildMinIos: enNombre(ios),
                  buildMinWeb: enNombre(web),
                  lienPlayStore: playStore.trim() || null,
                  lienAppStore: appStore.trim() || null,
                  messageMiseAJour: message.trim() || null,
                  comptesTest: numerosTest,
                })
              }
            >
              {maj.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              Enregistrer
            </Button>
          </div>
        )}

        <div className="flex items-start justify-between gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Refuser les applications sans version</p>
            <p className="text-sm text-zinc-500">
              Les applications d&apos;avant le suivi des versions ne peuvent plus se connecter. Elles affichent une erreur
              sans explication : prévenez d&apos;abord leurs utilisateurs par une annonce.
            </p>
          </div>
          <Switch
            checked={reglages.refuserSansVersion}
            disabled={!peutModifier || maj.isPending}
            onCheckedChange={(v) => (v ? setConfirmerRefus(true) : enregistrer({ refuserSansVersion: false }, "Refus levé"))}
            aria-label="Refuser les applications sans version"
          />
        </div>
        <ConfirmDialog
          open={confirmerRefus}
          onOpenChange={setConfirmerRefus}
          title="Refuser les applications sans version ?"
          description="Les téléphones qui n'ont pas installé une version récente ne pourront plus se connecter, jusqu'à leur mise à jour."
          confirmLabel="Refuser"
          variant="destructive"
          pending={maj.isPending}
          onConfirm={() => {
            enregistrer({ refuserSansVersion: true }, "Refus activé");
            setConfirmerRefus(false);
          }}
        />
        </div>
        {/* L'écran que voit un téléphone sous la version minimale (11/12/2026),
            avec le texte en cours de saisie. */}
        <PreviewPanel
          content={{ mode: "mise_a_jour", message, playStore: /^https:\/\//.test(playStore.trim()) }}
          lang={langue}
          onLangChange={setLangue}
          modalTitle="Aperçu de la mise à jour"
          className="self-start lg:sticky lg:top-4"
        />
      </CardContent>
    </Card>
  );
}

function Telechargement({
  apk,
  lien,
  peutModifier,
}: {
  apk: import("@/lib/api/application").ApkDepose | null;
  lien: string;
  peutModifier: boolean;
}) {
  const { addToast } = useToast();
  const depot = useUploadApk();
  const entree = useRef<HTMLInputElement>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [build, setBuild] = useState("");
  const [version, setVersion] = useState("");
  const [progression, setProgression] = useState(0);
  // La version 32 bits des anciens téléphones (10/12/2026), à côté du principal.
  const [ancien, setAncien] = useState(false);

  function choisir(f: File | null) {
    setFichier(f);
    // La CI nomme les fichiers `alanya-<construction>.apk` (64 bits) et
    // `alanya-<construction>-32bits.apk` : on propose le numéro et la variante.
    const m = f ? /alanya-(\d{1,7})(-32bits)?\.apk$/i.exec(f.name) ?? /(\d{1,7})[^\d]*\.apk$/i.exec(f.name) : null;
    setBuild(m ? m[1] : "");
    setAncien(!!f && /-32bits\.apk$/i.test(f.name));
  }

  function deposer() {
    if (!fichier) return;
    setProgression(0);
    depot.mutate(
      { fichier, build, version, ancien, onProgress: setProgression },
      {
        onSuccess: (a) => {
          addToast({ title: "APK déposé", description: `Construction ${a.build}, ${taille(a.taille)}.`, variant: "success" });
          setFichier(null);
          setBuild("");
          setVersion("");
          if (entree.current) entree.current.value = "";
        },
        onError: (e: unknown) => {
          const msg = (e as { response?: { data?: { error?: string | { message?: string } } } })?.response?.data?.error;
          addToast({
            title: "Dépôt impossible",
            description: typeof msg === "string" ? msg : msg?.message ?? "Vérifiez le fichier et le numéro de construction.",
            variant: "error",
          });
        },
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Téléchargement</CardTitle>
        <CardDescription>
          L&apos;APK que propose la page publique de téléchargement et le bouton « Mettre à jour ». Un nouveau dépôt
          remplace le précédent ; les téléphones plus anciens reçoivent alors une invitation à mettre à jour.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm">
            <Smartphone className="h-4 w-4 text-zinc-500" />
            {apk ? (
              <span>
                Construction <b>{apk.build}</b>
                {apk.version ? ` (${apk.version})` : ""} · {taille(apk.taille)} · déposé le {dateCourte(apk.deposeLe)}
                <span className="block text-xs text-zinc-500">
                  {apk.ancien
                    ? `Anciens téléphones (32 bits) : ${taille(apk.ancien.taille)}`
                    : "Pas de version pour les anciens téléphones (32 bits)."}
                </span>
              </span>
            ) : (
              <span className="text-zinc-500">Aucun APK déposé.</span>
            )}
          </div>
          <a href={lien} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:underline dark:text-indigo-400">
            Page de téléchargement <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {peutModifier && (
          <div className="space-y-3">
            <input
              ref={entree}
              type="file"
              accept=".apk,application/vnd.android.package-archive"
              onChange={(e) => choisir(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-1.5 file:text-sm dark:text-zinc-400 dark:file:bg-zinc-800"
            />
            {fichier && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="apk-variante">Téléphones</Label>
                  <select
                    id="apk-variante"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                    value={ancien ? "ancien" : "principal"}
                    onChange={(e) => setAncien(e.target.value === "ancien")}
                  >
                    <option value="principal">Récents (64 bits) — version principale</option>
                    <option value="ancien">Anciens (32 bits)</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Numéro de construction</Label>
                  <Input inputMode="numeric" value={build} onChange={(e) => setBuild(e.target.value)} placeholder="ex. 245" />
                </div>
                <div className="space-y-1.5">
                  <Label>Version affichée (facultatif)</Label>
                  <Input value={version} maxLength={40} onChange={(e) => setVersion(e.target.value)} placeholder="ex. 1.0.245" />
                </div>
                <div className="flex items-end">
                  <Button className="w-full" disabled={depot.isPending || !/^\d+$/.test(build.trim())} onClick={deposer}>
                    {depot.isPending ? (
                      <>
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> {progression} %
                      </>
                    ) : (
                      <>
                        <Upload className="mr-1.5 h-4 w-4" /> Déposer {taille(fichier.size)}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
