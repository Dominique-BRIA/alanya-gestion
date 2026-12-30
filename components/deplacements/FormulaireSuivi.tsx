"use client";

import { useState } from "react";
import { Loader2, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ouvrirSuivi } from "@/lib/api/deplacements";
import { erreurServeur } from "@/lib/erreur-serveur";

/** Un Alanya ID et un motif : c'est tout ce qu'il faut pour suivre quelqu'un. */
export function FormulaireSuivi({
  avant,
  onOuvert,
  onEchec,
}: {
  /** Appelé dans le geste même : c'est là qu'un onglet a le droit de s'ouvrir. */
  avant?: () => void;
  onOuvert: (id: string) => void;
  onEchec?: () => void;
}) {
  const [numero, setNumero] = useState("");
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string>();
  const pret = /^\d{4,15}$/.test(numero.replace(/\s/g, "")) && motif.trim().length >= 5;

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret || enCours) return;
    setErreur(undefined);
    setEnCours(true);
    avant?.();
    try {
      const s = await ouvrirSuivi(numero.replace(/\s/g, ""), motif.trim());
      setNumero("");
      setMotif("");
      onOuvert(s.id);
    } catch (err) {
      onEchec?.();
      setErreur(erreurServeur(err) ?? "Le suivi n'a pas pu être ouvert");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={envoyer} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="suivi-numero">Alanya ID</Label>
        <Input id="suivi-numero" inputMode="numeric" autoComplete="off" value={numero} onChange={(e) => setNumero(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="suivi-motif">Pourquoi suivre cette personne ?</Label>
        <Input id="suivi-motif" autoComplete="off" maxLength={300} value={motif} onChange={(e) => setMotif(e.target.value)} />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Le motif reste au journal, avec votre nom.</p>
      </div>
      {erreur && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {erreur}
        </p>
      )}
      <Button type="submit" disabled={!pret || enCours}>
        {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
        <span className="ml-2">Suivre sur la carte</span>
      </Button>
    </form>
  );
}
