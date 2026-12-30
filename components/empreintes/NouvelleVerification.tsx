"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileSearch, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { creerDemande } from "@/lib/api/empreintes";
import { enBlocs, tailleLisible } from "@/lib/empreinte";
import { erreurServeur } from "@/lib/erreur-serveur";

const TAILLE_MAX = 250 * 1024 * 1024;

export function NouvelleVerification() {
  const qc = useQueryClient();
  const { addToast } = useToast();
  const champ = useRef<HTMLInputElement>(null);
  const [motif, setMotif] = useState("");
  const [code, setCode] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [envoye, setEnvoye] = useState(0);

  const creer = useMutation({
    mutationFn: () => creerDemande({ motif: motif.trim(), empreinte: code.replace(/\s/g, ""), fichier }, setEnvoye),
    onSuccess: () => {
      addToast({ title: "Demande envoyée", description: "Une autre personne doit l'autoriser.", variant: "success" });
      setMotif("");
      setCode("");
      setFichier(null);
      if (champ.current) champ.current.value = "";
      void qc.invalidateQueries({ queryKey: ["admin-empreintes"] });
      void qc.invalidateQueries({ queryKey: ["admin-empreintes-journal"] });
    },
    onError: (e) => addToast({ title: "Demande impossible", description: erreurServeur(e), variant: "error" }),
    onSettled: () => setEnvoye(0),
  });

  const complet = code.replace(/\s/g, "").length === 32;
  const tropGros = !!fichier && fichier.size > TAILLE_MAX;
  const manque =
    !fichier && !code
      ? "Déposez le document, ou saisissez l'empreinte visible sur son bord."
      : code && !complet
        ? "L'empreinte visible compte 32 caractères."
        : tropGros
          ? "Le fichier dépasse 250 Mo."
          : motif.trim().length < 10
            ? "Écrivez le motif, en dix caractères au moins."
            : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nouvelle vérification</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fichier">Document, photo, vidéo ou audio</Label>
            <input
              id="fichier"
              ref={champ}
              type="file"
              accept="application/pdf,image/*,video/*,audio/*"
              disabled={creer.isPending}
              onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
              className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-transparent file:px-3 file:py-1.5 file:text-sm dark:file:border-zinc-700"
            />
            {fichier ? (
              <p className="flex items-center gap-2 text-xs text-zinc-500">
                {tailleLisible(fichier.size)}
                <button
                  type="button"
                  className="inline-flex items-center gap-1 underline"
                  onClick={() => {
                    setFichier(null);
                    if (champ.current) champ.current.value = "";
                  }}
                >
                  <X className="h-3 w-3" /> Retirer
                </button>
              </p>
            ) : (
              <p className="text-xs text-zinc-500">Le serveur y lit l&apos;empreinte cachée, et ne garde pas le fichier.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="empreinte">Empreinte visible</Label>
            <Input
              id="empreinte"
              value={code}
              autoComplete="off"
              spellCheck={false}
              placeholder="3F9A 0C1E 77B2 …"
              disabled={creer.isPending}
              onChange={(e) => setCode(enBlocs(e.target.value))}
            />
            <p className="text-xs text-zinc-500">Donnez les deux pour les comparer.</p>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="motif">Motif</Label>
          <Textarea
            id="motif"
            value={motif}
            maxLength={500}
            disabled={creer.isPending}
            placeholder="Pourquoi cette copie doit-elle être vérifiée ?"
            onChange={(e) => setMotif(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-500" aria-live="polite">
            {creer.isPending && fichier ? `Envoi : ${envoye} %` : (manque ?? "")}
          </p>
          <Button disabled={!!manque || creer.isPending} onClick={() => creer.mutate()}>
            {creer.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSearch className="mr-2 h-4 w-4" />}
            Demander la vérification
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
