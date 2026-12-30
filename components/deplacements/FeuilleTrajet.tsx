"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchTrajet } from "@/lib/api/deplacements";
import { longueurM, texteDistance, troncons } from "@/lib/deplacements";
import { erreurServeur } from "@/lib/erreur-serveur";

const CarteTrajet = dynamic(() => import("./Carte").then((m) => m.CarteTrajet), { ssr: false });

const complet = (d: string | Date) => new Date(d).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
/** La valeur d'un champ `datetime-local`, à l'heure de l'ordinateur. */
const champ = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/**
 * Le trajet à imprimer. Ce qu'on voit est la feuille elle-même, à sa taille
 * A4 paysage : la carte n'a donc pas à se redimensionner au moment d'imprimer.
 */
export function FeuilleTrajet({ id, nom, onFermer }: { id: string; nom: string; onFermer: () => void }) {
  const [du, setDu] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return champ(d);
  });
  const [au, setAu] = useState(() => champ(new Date()));
  const [prete, setPrete] = useState(false);
  const { data, error, isPending, mutate } = useMutation({
    mutationFn: () => fetchTrajet(id, new Date(du), new Date(au)),
    onMutate: () => setPrete(false),
  });
  const n = data?.positions.length ?? 0;

  return (
    <div role="dialog" aria-label={`Trajet de ${nom}`} className="feuille-trajet absolute inset-0 z-[1100] overflow-auto bg-zinc-200 dark:bg-zinc-900">
      <style>{`
        @page { size: A4 landscape; margin: 10mm; }
        @media print {
          html, body { height: auto !important; background: #fff !important; }
          .cache-impression { display: none !important; }
          .plein-ecran-carte, .feuille-trajet { position: static !important; height: auto !important; overflow: visible !important; background: #fff !important; }
          .feuille { box-shadow: none !important; margin: 0 !important; padding: 0 !important; }
          .feuille, .feuille * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .leaflet-control-zoom { display: none !important; }
        }`}</style>
      <form
        className="cache-impression sticky top-0 z-[1200] flex flex-wrap items-end gap-3 border-b border-zinc-300 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950"
        onSubmit={(e) => {
          e.preventDefault();
          mutate();
        }}
      >
        <div>
          <Label htmlFor="trajet-du">Du</Label>
          <Input id="trajet-du" type="datetime-local" value={du} max={au} onChange={(e) => setDu(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="trajet-au">Au</Label>
          <Input id="trajet-au" type="datetime-local" value={au} min={du} onChange={(e) => setAu(e.target.value)} required />
        </div>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Afficher le trajet
        </Button>
        {n > 0 && (
          <Button type="button" variant="outline" disabled={!prete} onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" /> {prete ? "Imprimer" : "Carte en préparation"}
          </Button>
        )}
        <Button type="button" variant="outline" className="ml-auto" onClick={onFermer}>
          <X className="mr-2 h-4 w-4" /> Revenir au direct
        </Button>
      </form>

      {error && <p role="alert" className="p-6 text-sm text-red-700 dark:text-red-300">{erreurServeur(error)}</p>}
      {!data && !error && <p className="p-6 text-sm text-zinc-700 dark:text-zinc-300">Choisissez une période, 31 jours au plus.</p>}
      {data && n === 0 && (
        <p className="p-6 text-sm text-zinc-700 dark:text-zinc-300">Aucune position relevée pendant cette période.</p>
      )}
      {data && n > 0 && (
        <section className="feuille mx-auto my-6 w-[277mm] bg-white p-6 text-zinc-900 shadow">
          <header className="mb-3 flex items-end justify-between gap-6">
            <div>
              <h1 className="text-xl font-bold">Trajet : {data.personne.nom}</h1>
              <p className="text-sm">
                Alanya ID {data.personne.numero}
                {data.personne.organisation ? `, ${data.personne.organisation}` : ""}
              </p>
            </div>
            <p className="text-right text-sm">
              Du {complet(data.positions[0].le)}
              <br />
              au {complet(data.positions[n - 1].le)}
            </p>
          </header>
          <div className="h-[142mm] w-full border border-zinc-400">
            <CarteTrajet key={data.du + data.au} positions={data.positions} onPrete={() => setPrete(true)} />
          </div>
          <footer className="mt-2 flex justify-between gap-6 text-xs">
            <p>
              Environ {texteDistance(longueurM(data.positions))}, {n} position{n > 1 ? "s" : ""} relevée{n > 1 ? "s" : ""}.
              {troncons(data.positions).some((t) => !t.sur) && " En pointillé : plus de 15 minutes sans relevé, chemin inconnu."}
              {data.incomplet && " La période contient trop de positions : le tracé s'arrête avant la fin."}
            </p>
            <p className="shrink-0">Imprimé le {complet(new Date())}</p>
          </footer>
        </section>
      )}
    </div>
  );
}
