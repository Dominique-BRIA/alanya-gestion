"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, FolderOpen, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { usePermissions } from "@/hooks/usePermissions";
import { creerCle, fetchAvis, fetchCles, resumeAvis, revoquerCle, type CleDossier } from "@/lib/api/dossiers";
import { erreurServeur } from "@/lib/erreur-serveur";

const EXEMPLE = `POST /api/v1/case-updates
X-Api-Key: ak_plat_...

{
  "to": "numéro Alanya de la personne",
  "event": "taken_over",
  "header": { "organisation_id": 1, "unit_id": 2, "service_id": 3 },
  "case_reference": "numéro du dossier",
  "client_reference": "identifiant de l'envoi chez vous"
}`;

const date = (d: string) => new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

export default function DossiersPage() {
  const { can, isLoading } = usePermissions();
  const [page, setPage] = useState(1);
  const lire = can("dossiers.read");
  const { data, error } = useQuery({ queryKey: ["admin-dossiers", page], queryFn: () => fetchAvis(page), enabled: lire });

  if (isLoading) return null;
  if (!lire) return <p className="text-sm text-zinc-500">Vous n&apos;avez pas accès à cette page.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <FolderOpen className="h-6 w-6 text-zinc-500" /> Suivi de dossier
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          Un logiciel de gestion prévient ici une personne de l&apos;avancement de son dossier. Le message part au nom de
          l&apos;organisation. La personne ne peut pas y répondre, et le nom de l&apos;agent n&apos;apparaît jamais.
        </p>
      </div>

      {can("dossiers.cles") && <Cles />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Avis envoyés{data ? ` (${data.total})` : ""}</CardTitle>
        </CardHeader>
        <CardContent>
          {error && <p className="text-sm text-red-700 dark:text-red-300">{erreurServeur(error)}</p>}
          {!data && !error && <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />}
          {data?.items.length === 0 && <p className="text-sm text-zinc-500">Aucun avis envoyé.</p>}
          {!!data?.items.length && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-zinc-500 dark:border-zinc-800">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Organisation</th>
                    <th className="py-2 pr-4 font-medium">Dossier</th>
                    <th className="py-2 pr-4 font-medium">Avis</th>
                    <th className="py-2 font-medium">Destinataire</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((a) => (
                    <tr key={a.id} className="border-b align-top last:border-0 dark:border-zinc-800">
                      <td className="whitespace-nowrap py-2 pr-4">{date(a.creeLe)}</td>
                      <td className="py-2 pr-4">
                        {a.organisation}
                        <span className="block text-xs text-zinc-500">{a.unite}</span>
                      </td>
                      <td className="py-2 pr-4">{a.reference ?? "Sans numéro"}</td>
                      <td className="py-2 pr-4">
                        {resumeAvis(a)}
                        {!a.envoye && <span className="block text-xs text-red-700 dark:text-red-300">Envoi interrompu</span>}
                      </td>
                      <td className="py-2">
                        {a.destinataire.nom}
                        <span className="block text-xs text-zinc-500">{a.destinataire.numero}</span>
                      </td>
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

function Cles() {
  const qc = useQueryClient();
  const { addToast } = useToast();
  const [nom, setNom] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [copie, setCopie] = useState(false);
  const [aRevoquer, setARevoquer] = useState<CleDossier | null>(null);
  const { data: cles, error } = useQuery({ queryKey: ["admin-cles-dossier"], queryFn: fetchCles });
  const relire = () => void qc.invalidateQueries({ queryKey: ["admin-cles-dossier"] });
  const echec = (e: unknown) => addToast({ title: "Action impossible", description: erreurServeur(e), variant: "error" });

  const creer = useMutation({
    mutationFn: creerCle,
    onSuccess: (r) => {
      setSecret(r.secret);
      setCopie(false);
      setNom("");
      relire();
    },
    onError: echec,
  });
  const revoquer = useMutation({
    mutationFn: revoquerCle,
    onSuccess: () => {
      addToast({ title: "Clé révoquée", variant: "success" });
      setARevoquer(null);
      relire();
    },
    onError: echec,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Clés d&apos;accès</CardTitle>
        <CardDescription>
          Une clé peut écrire au nom de toutes les organisations. Donnez-la seulement au logiciel qui gère les dossiers.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            creer.mutate(nom.trim());
          }}
        >
          <div className="w-72 max-w-full space-y-1">
            <Label htmlFor="nom-cle">Nom de la clé</Label>
            <Input id="nom-cle" value={nom} maxLength={80} placeholder="Logiciel qui l'utilisera" onChange={(e) => setNom(e.target.value)} />
          </div>
          <Button type="submit" disabled={nom.trim().length < 2 || creer.isPending}>
            Créer la clé
          </Button>
        </form>

        {secret && (
          <div className="space-y-2 rounded-lg border border-amber-300 p-4 text-sm dark:border-amber-800">
            <p className="font-medium">Copiez cette clé maintenant : elle ne sera plus jamais affichée.</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded bg-zinc-100 px-2 py-1.5 text-xs dark:bg-zinc-800">{secret}</code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void navigator.clipboard.writeText(secret).then(() => setCopie(true)).catch(echec)}
              >
                {copie ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
                {copie ? "Copiée" : "Copier"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSecret(null)}>
                Fermer
              </Button>
            </div>
          </div>
        )}

        {error && <p className="text-sm text-red-700 dark:text-red-300">{erreurServeur(error)}</p>}
        {cles?.length === 0 && <p className="text-sm text-zinc-500">Aucune clé pour le moment.</p>}
        {!!cles?.length && (
          <ul className="divide-y dark:divide-zinc-800">
            {cles.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{c.nom}</p>
                  <p className="text-xs text-zinc-500">
                    {c.prefixe}…, créée le {date(c.creeeLe)}, {c.utiliseeLe ? `utilisée le ${date(c.utiliseeLe)}` : "jamais utilisée"}
                  </p>
                </div>
                {c.actif ? (
                  <Button size="sm" variant="outline" onClick={() => setARevoquer(c)}>
                    Révoquer
                  </Button>
                ) : (
                  <span className="text-zinc-500">Révoquée</span>
                )}
              </li>
            ))}
          </ul>
        )}

        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Comment l&apos;appeler</summary>
          <pre className="mt-2 overflow-x-auto rounded bg-zinc-100 p-3 text-xs dark:bg-zinc-800">{EXEMPLE}</pre>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-zinc-600 dark:text-zinc-400">
            <li>
              <code>taken_over</code> : dossier pris en charge.
            </li>
            <li>
              <code>transferred</code> : dossier transféré. Ajoutez <code>transfer_to.service_id</code>.
            </li>
            <li>
              <code>document_missing</code> : pièce manquante. Ajoutez <code>missing_document</code>, tapé par l&apos;agent.
            </li>
            <li>
              À la place de <code>header</code>, vous pouvez donner <code>agent</code>, le numéro Alanya de l&apos;agent :
              son service, son unité et son organisation sont retrouvés.
            </li>
            <li>
              Avec la même <code>client_reference</code>, un appel répété n&apos;envoie qu&apos;un seul message.
            </li>
          </ul>
        </details>
      </CardContent>

      <ConfirmDialog
        open={aRevoquer !== null}
        onOpenChange={(o) => !o && setARevoquer(null)}
        title={`Révoquer « ${aRevoquer?.nom ?? ""} » ?`}
        description="Le logiciel qui l'utilise ne pourra plus prévenir personne. Une clé révoquée ne se réactive pas."
        confirmLabel="Révoquer"
        variant="destructive"
        pending={revoquer.isPending}
        onConfirm={() => aRevoquer && revoquer.mutate(aRevoquer.id)}
      />
    </Card>
  );
}
