"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, Expand, Loader2, PanelLeftClose, PanelLeftOpen, Plus, Route, Shrink, X } from "lucide-react";
import { FeuilleTrajet } from "@/components/deplacements/FeuilleTrajet";
import { FormulaireSuivi } from "@/components/deplacements/FormulaireSuivi";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/hooks/usePermissions";
import { arreterSuivi, lireSuivi, type PersonneSuivie } from "@/lib/api/deplacements";
import { isAuthenticated } from "@/lib/auth";
import { ajouter, anciennete, longueurM, texteDistance, type Position } from "@/lib/deplacements";
import { erreurServeur } from "@/lib/erreur-serveur";
import { cn } from "@/lib/utils";

const CarteDirect = dynamic(() => import("@/components/deplacements/Carte").then((m) => m.CarteDirect), {
  ssr: false,
  loading: () => <Loader2 className="m-6 h-6 w-6 animate-spin text-zinc-500" />,
});

const CADENCE_MS = 4_000;

interface Suivi {
  id: string;
  personne: PersonneSuivie | null;
  positions: Position[];
  /** Le serveur ne veut plus : suivi terminé, accord retiré, organisation quittée. */
  arret?: string;
  /** Une lecture a échoué : on réessaie, en le disant. */
  coupure?: boolean;
}

/**
 * LA CARTE EN DIRECT, EN PLEIN ÉCRAN (réunion du 30/12/2026, A11).
 *
 * Hors du cadre de la console : elle est faite pour être projetée. Les suivis
 * ouverts sont dans l'adresse, un rechargement les retrouve.
 */
export default function CartePage() {
  const { can, isLoading } = usePermissions();
  const [suivis, setSuivis] = useState<Suivi[]>([]);
  const [suivie, setSuivie] = useState<string | null>(null);
  const [cadrage, setCadrage] = useState(0);
  const [panneau, setPanneau] = useState(true);
  const [ajout, setAjout] = useState(false);
  const [trajet, setTrajet] = useState<string | null>(null);
  const [plein, setPlein] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const curseurs = useRef(new Map<string, string>());
  const enLecture = useRef(new Set<string>());
  const racine = useRef<HTMLDivElement>(null);
  const permis = can("deplacements.suivre");

  useEffect(() => {
    document.title = "Suivi en direct";
    if (!isAuthenticated()) {
      window.location.href = "/gestion/login";
      return;
    }
    const ids = (new URLSearchParams(window.location.search).get("suivis") ?? "").split(",").filter(Boolean);
    setSuivis(ids.filter((id, i) => ids.indexOf(id) === i).map((id) => ({ id, personne: null, positions: [] })));
    if (ids.length === 0) setAjout(true);
    const f = () => setPlein(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  const memoriser = (ids: string[]) =>
    window.history.replaceState(null, "", `${window.location.pathname}${ids.length ? `?suivis=${ids.join(",")}` : ""}`);

  const lire = useCallback(async (id: string) => {
    // Une lecture lente n'en laisse pas partir une seconde derrière elle.
    if (enLecture.current.has(id)) return;
    enLecture.current.add(id);
    try {
      const r = await lireSuivi(id, curseurs.current.get(id) ?? null);
      curseurs.current.set(id, r.curseur);
      setSuivis((s) =>
        s.map((x) => (x.id === id ? { ...x, personne: r.personne, positions: ajouter(x.positions, r.positions), coupure: false } : x)),
      );
    } catch (e) {
      const statut = (e as { response?: { status?: number } })?.response?.status;
      const fini = statut === 404 || statut === 409 || statut === 410 || statut === 403;
      setSuivis((s) => s.map((x) => (x.id === id ? { ...x, ...(fini ? { arret: erreurServeur(e) } : { coupure: true }) } : x)));
    } finally {
      enLecture.current.delete(id);
    }
  }, []);

  const actifs = useMemo(() => suivis.filter((s) => !s.arret).map((s) => s.id).join(), [suivis]);
  useEffect(() => {
    if (!permis || !actifs) return;
    const tour = () => {
      setMaintenant(Date.now());
      actifs.split(",").forEach((id) => void lire(id));
    };
    tour();
    const t = setInterval(tour, CADENCE_MS);
    return () => clearInterval(t);
  }, [permis, actifs, lire]);

  function retirer(id: string) {
    const reste = suivis.filter((s) => s.id !== id);
    if (!suivis.find((s) => s.id === id)?.arret) void arreterSuivi(id).catch(() => {});
    curseurs.current.delete(id);
    setSuivis(reste);
    if (suivie === id) setSuivie(null);
    memoriser(reste.map((s) => s.id));
  }

  if (isLoading) return <Loader2 className="m-6 h-6 w-6 animate-spin text-zinc-500" />;
  if (!permis) {
    return (
      <p className="p-6 text-sm">
        Il faut la fonction « Suivre une personne en direct » pour ouvrir cette carte.
      </p>
    );
  }

  const enTrajet = suivis.find((s) => s.id === trajet);

  return (
    <div ref={racine} className="plein-ecran-carte fixed inset-0 flex bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {panneau && (
        <aside className="cache-impression flex w-80 max-w-[85vw] shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between border-b border-zinc-200 p-3 dark:border-zinc-800">
            <h1 className="font-semibold">Suivi en direct</h1>
            <Button size="sm" variant="ghost" aria-label="Cacher la liste" onClick={() => setPanneau(false)}>
              <PanelLeftClose className="h-5 w-5" />
            </Button>
          </div>
          <ul className="flex-1 divide-y divide-zinc-200 overflow-y-auto dark:divide-zinc-800">
            {suivis.map((s) => {
              const d = s.positions.at(-1);
              const age = d ? anciennete(d.le, maintenant) : null;
              return (
                <li key={s.id} className="space-y-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{s.personne?.nom ?? "Chargement"}</p>
                      <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {s.personne?.numero}
                        {s.personne?.organisation ? `, ${s.personne.organisation}` : ""}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" aria-label={`Arrêter de suivre ${s.personne?.nom ?? "cette personne"}`} onClick={() => retirer(s.id)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  {s.arret ? (
                    <p role="status" className="text-sm font-medium">{s.arret}</p>
                  ) : (
                    <>
                      <p className="flex items-center gap-2 text-sm">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-3 w-3 shrink-0 rounded-full border-2",
                            age?.recente ? "border-green-700 bg-green-700" : "border-zinc-500 bg-transparent",
                          )}
                        />
                        {s.coupure
                          ? "Connexion perdue, nouvel essai"
                          : age
                            ? `${age.recente ? "Position" : "Ancienne position"} ${age.texte}`
                            : s.personne
                              ? "Aucune position reçue"
                              : ""}
                      </p>
                      {s.positions.length > 1 && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Environ {texteDistance(longueurM(s.positions))} depuis l&apos;ouverture
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant={suivie === s.id ? "default" : "outline"}
                          aria-pressed={suivie === s.id}
                          disabled={!d}
                          onClick={() => setSuivie(suivie === s.id ? null : s.id)}
                        >
                          <Crosshair className="mr-1.5 h-4 w-4" /> {suivie === s.id ? "Au centre" : "Garder au centre"}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setTrajet(s.id)}>
                          <Route className="mr-1.5 h-4 w-4" /> Trajet
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
            {ajout ? (
              <FormulaireSuivi
                onOuvert={(id) => {
                  setAjout(false);
                  setSuivis((s) => [...s, { id, personne: null, positions: [] }]);
                  memoriser([...suivis.map((s) => s.id), id]);
                }}
              />
            ) : (
              <Button variant="outline" className="w-full" onClick={() => setAjout(true)}>
                <Plus className="mr-2 h-4 w-4" /> Suivre une autre personne
              </Button>
            )}
          </div>
        </aside>
      )}

      <main className="relative min-w-0 flex-1">
        <CarteDirect
          personnes={suivis
            .filter((s) => !s.arret && s.personne)
            .map((s) => ({
              id: s.id,
              nom: s.personne!.nom,
              positions: s.positions,
              recente: s.positions.length > 0 && anciennete(s.positions.at(-1)!.le, maintenant).recente,
            }))}
          suivie={suivie}
          cadrage={cadrage}
        />
        <div className="cache-impression absolute right-3 top-3 z-[1000] flex gap-2">
          {!panneau && (
            <Button variant="outline" className="bg-white dark:bg-zinc-950" onClick={() => setPanneau(true)}>
              <PanelLeftOpen className="mr-2 h-4 w-4" /> Liste
            </Button>
          )}
          <Button
            variant="outline"
            className="bg-white dark:bg-zinc-950"
            onClick={() => {
              setSuivie(null);
              setCadrage((c) => c + 1);
            }}
          >
            <Crosshair className="mr-2 h-4 w-4" /> Tout voir
          </Button>
          <Button
            variant="outline"
            className="bg-white dark:bg-zinc-950"
            onClick={() => void (plein ? document.exitFullscreen() : racine.current?.requestFullscreen())}
          >
            {plein ? <Shrink className="mr-2 h-4 w-4" /> : <Expand className="mr-2 h-4 w-4" />}
            {plein ? "Quitter le plein écran" : "Plein écran"}
          </Button>
        </div>
      </main>

      {enTrajet && <FeuilleTrajet id={enTrajet.id} nom={enTrajet.personne?.nom ?? ""} onFermer={() => setTrajet(null)} />}
    </div>
  );
}
