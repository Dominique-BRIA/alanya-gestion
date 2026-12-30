"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2, Navigation } from "lucide-react";
import { FormulaireSuivi } from "@/components/deplacements/FormulaireSuivi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { usePermissions } from "@/hooks/usePermissions";
import { fetchSuivis } from "@/lib/api/deplacements";
import { erreurServeur } from "@/lib/erreur-serveur";

const date = (d: string) => new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
// `window.open` ne connaît pas le `basePath` de Next.
const adresse = (id: string) => `/gestion/deplacements/carte?suivis=${id}`;

export default function DeplacementsPage() {
  const { can, isLoading } = usePermissions();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const onglet = useRef<Window | null>(null);
  const lire = can("deplacements.read");
  const suivre = can("deplacements.suivre");
  const { data, error } = useQuery({
    queryKey: ["admin-deplacements", page],
    queryFn: () => fetchSuivis(page),
    enabled: lire,
    refetchInterval: 30_000,
  });

  if (isLoading) return null;
  if (!lire) return <p className="text-sm text-zinc-500">Vous n&apos;avez pas accès à cette page.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Navigation className="h-6 w-6 text-zinc-500" /> Suivi en direct
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          On peut suivre une personne rattachée à une organisation, si elle l&apos;a accepté dans son application. Son
          téléphone lui affiche qu&apos;elle est suivie, tant que la carte est ouverte.
        </p>
      </div>

      {suivre ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Suivre une personne</CardTitle>
            <CardDescription>La carte s&apos;ouvre dans un nouvel onglet, à projeter en plein écran si besoin.</CardDescription>
          </CardHeader>
          <CardContent className="max-w-md">
            <FormulaireSuivi
              avant={() => {
                onglet.current = window.open("about:blank", "_blank");
              }}
              onOuvert={(id) => {
                if (onglet.current) onglet.current.location.href = adresse(id);
                else window.location.href = adresse(id);
                qc.invalidateQueries({ queryKey: ["admin-deplacements"] });
              }}
              onEchec={() => onglet.current?.close()}
            />
          </CardContent>
        </Card>
      ) : (
        <p className="max-w-2xl rounded-lg border border-zinc-200 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
          Vous lisez le journal. Pour ouvrir la carte, il faut la fonction « Suivre une personne en direct », que le
          super-administrateur donne dans « Fonctions ».
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Journal des suivis{data ? ` (${data.total})` : ""}</CardTitle>
        </CardHeader>
        <CardContent>
          {error && <p className="text-sm text-red-700 dark:text-red-300">{erreurServeur(error)}</p>}
          {!data && !error && <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />}
          {data?.items.length === 0 && <p className="text-sm text-zinc-500">Personne n&apos;a encore été suivi.</p>}
          {!!data?.items.length && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-zinc-500 dark:border-zinc-800">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Début</th>
                    <th className="py-2 pr-4 font-medium">Fin</th>
                    <th className="py-2 pr-4 font-medium">Personne suivie</th>
                    <th className="py-2 pr-4 font-medium">Par</th>
                    <th className="py-2 font-medium">Motif</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((s) => (
                    <tr key={s.id} className="border-b align-top last:border-0 dark:border-zinc-800">
                      <td className="whitespace-nowrap py-2 pr-4">{date(s.debut)}</td>
                      <td className="whitespace-nowrap py-2 pr-4">
                        {s.enCours ? "En cours" : s.fin ? date(s.fin) : ""}
                        {s.enCours && s.aMoi && suivre && (
                          <a
                            href={adresse(s.id)}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 flex items-center gap-1 text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300"
                          >
                            Voir la carte <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </td>
                      <td className="py-2 pr-4">
                        {s.personne.nom}
                        <span className="block text-xs text-zinc-500">
                          {s.personne.numero}
                          {s.personne.organisation ? `, ${s.personne.organisation}` : ""}
                        </span>
                      </td>
                      <td className="py-2 pr-4">{s.suiveur}</td>
                      <td className="max-w-xs break-words py-2">{s.motif}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && data.pages > 1 && (
            <div className="mt-4 flex items-center gap-3 text-sm">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Précédente
              </Button>
              <span>
                Page {page} sur {data.pages}
              </span>
              <Button size="sm" variant="outline" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
                Suivante
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
