"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Fingerprint, Loader2 } from "lucide-react";
import { NouvelleVerification } from "@/components/empreintes/NouvelleVerification";
import { LigneDemande } from "@/components/empreintes/LigneDemande";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabPanel } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/usePermissions";
import { fetchDemandes, fetchJournal } from "@/lib/api/empreintes";
import { enBlocs, LIBELLE_GESTE_ACCES } from "@/lib/empreinte";
import { erreurServeur } from "@/lib/erreur-serveur";

type Onglet = "demandes" | "journal";

/**
 * Vérifier une empreinte (30/12/2026). L'une demande, l'autre autorise ; chaque
 * geste est au journal. Le serveur garde toutes les règles.
 */
export default function EmpreintesPage() {
  const { can, isLoading } = usePermissions();
  const [onglet, setOnglet] = useState<Onglet>("demandes");
  if (isLoading) return null;
  if (!can("empreintes.read")) return <p className="text-sm text-zinc-500">Vous n&apos;avez pas accès à cette page.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Fingerprint className="h-6 w-6 text-zinc-500" /> Empreintes
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          Retrouver à qui a été remise la copie d&apos;un document. Une personne demande, une autre autorise, et chaque
          accès est inscrit au journal.
        </p>
      </div>
      {can("empreintes.demander") && <NouvelleVerification />}
      <Tabs<Onglet>
        idPrefix="empreintes"
        aria-label="Empreintes"
        value={onglet}
        onChange={setOnglet}
        items={[
          { value: "demandes", label: "Demandes" },
          { value: "journal", label: "Journal des accès" },
        ]}
      />
      <TabPanel idPrefix="empreintes" value="demandes" active={onglet === "demandes"}>
        <Demandes />
      </TabPanel>
      <TabPanel idPrefix="empreintes" value="journal" active={onglet === "journal"}>
        {onglet === "journal" && <Journal />}
      </TabPanel>
    </div>
  );
}

function Demandes() {
  const [page, setPage] = useState(1);
  const { data, error } = useQuery({
    queryKey: ["admin-empreintes", page],
    queryFn: () => fetchDemandes(page),
    placeholderData: keepPreviousData,
    // L'accord de la seconde personne arrive pendant que la première attend.
    refetchInterval: 20_000,
  });
  if (error) return <p className="text-sm text-red-700 dark:text-red-300">{erreurServeur(error)}</p>;
  if (!data) return <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />;
  if (data.total === 0) return <p className="py-8 text-center text-sm text-zinc-500">Aucune demande de vérification.</p>;
  return (
    <div className="space-y-3">
      {data.items.map((d) => (
        <LigneDemande key={d.id} demande={d} />
      ))}
      <Pages page={page} total={data.total} parPage={data.limit} onChange={setPage} />
    </div>
  );
}

function Journal() {
  const [page, setPage] = useState(1);
  const { data, error } = useQuery({
    queryKey: ["admin-empreintes-journal", page],
    queryFn: () => fetchJournal(page),
    placeholderData: keepPreviousData,
  });
  if (error) return <p className="text-sm text-red-700 dark:text-red-300">{erreurServeur(error)}</p>;
  if (!data) return <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />;
  if (data.total === 0) return <p className="py-8 text-center text-sm text-zinc-500">Aucun accès enregistré.</p>;
  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
              <tr>
                {["Date", "Personne", "Geste", "Demande", "Empreinte", "Machine"].map((t) => (
                  <th key={t} scope="col" className="px-4 py-3 font-medium">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.items.map((a) => (
                <tr key={a.id} className="border-b border-zinc-100 align-top last:border-0 dark:border-zinc-800/60">
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{new Date(a.date).toLocaleString("fr-FR")}</td>
                  <td className="px-4 py-3">
                    {a.nom}
                    {a.email && <span className="block text-xs text-zinc-500">{a.email}</span>}
                  </td>
                  <td className="px-4 py-3">{LIBELLE_GESTE_ACCES[a.geste] ?? a.geste}</td>
                  <td className="px-4 py-3 tabular-nums">n° {a.demandeId}</td>
                  <td className="px-4 py-3 text-xs">{enBlocs(a.empreinte) || "Non lue"}</td>
                  <td className="px-4 py-3 text-xs text-zinc-500">
                    {[a.systeme, a.navigateur].filter(Boolean).join(", ") || "Inconnue"}
                    {a.ip && <span className="block">{a.ip}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Pages page={page} total={data.total} parPage={data.limit} onChange={setPage} />
    </div>
  );
}

function Pages({ page, total, parPage, onChange }: { page: number; total: number; parPage: number; onChange: (p: number) => void }) {
  const pages = Math.ceil(total / parPage);
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between text-sm text-zinc-500">
      <span>
        Page {page} sur {pages}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft className="mr-1 h-4 w-4" /> Précédent
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Suivant <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
