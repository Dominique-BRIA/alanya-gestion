"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { Plateforme, VersionConnue } from "@/lib/api/application";

/**
 * CHOISIR UNE VERSION AU LIEU DE LA TAPER (11/12/2026, demande du user).
 *
 * La liste montre les versions déjà vues sur cette plateforme (et l'APK
 * publiée), avec un libellé lisible et le nombre d'appareils. « Autre
 * numéro… » ouvre une saisie libre, VÉRIFIÉE selon le format de la plateforme
 * — le serveur refait la même vérification.
 *
 * `valeur` : le numéro en texte, "" pour « aucune ».
 */

const AUTRE = "__autre__";

/** Même règle que `buildPlausible` du serveur. */
export function formatVersionValide(p: Plateforme, texte: string): boolean {
  if (texte.trim() === "") return true;
  if (!/^\d+$/.test(texte.trim())) return false;
  const n = Number(texte.trim());
  if (n <= 0) return false;
  return p === "web" ? n >= 20_000_000 && n <= 99_999_999 : n <= 999_999;
}

export function aideFormat(p: Plateforme): string {
  return p === "web"
    ? "8 chiffres : la minute de construction du site (ex. 29950184)"
    : `le numéro de construction ${p === "ios" ? "iPhone" : "Android"} (ex. 809)`;
}

export function ChoixVersion({
  plateforme,
  valeur,
  onChange,
  connues,
  disabled,
  vide = "aucune",
  id,
}: {
  plateforme: Plateforme;
  valeur: string;
  onChange: (v: string) => void;
  connues: VersionConnue[];
  disabled?: boolean;
  /** Le libellé de l'option vide. */
  vide?: string;
  id?: string;
}) {
  const liste = connues.filter((v) => v.plateforme === plateforme).sort((a, b) => b.build - a.build);
  const dansListe = valeur !== "" && liste.some((v) => String(v.build) === valeur);
  const [autre, setAutre] = useState(valeur !== "" && !dansListe);
  const invalide = autre && !formatVersionValide(plateforme, valeur);

  return (
    <div className="space-y-1.5">
      <select
        id={id}
        className="h-10 w-full rounded-md border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        value={autre ? AUTRE : valeur}
        disabled={disabled}
        onChange={(e) => {
          if (e.target.value === AUTRE) {
            setAutre(true);
            onChange("");
          } else {
            setAutre(false);
            onChange(e.target.value);
          }
        }}
      >
        <option value="">{vide}</option>
        {liste.map((v) => (
          <option key={v.build} value={String(v.build)}>
            {v.libelle}
            {v.publiee ? " — publiée" : ""}
            {v.appareils ? ` — ${v.appareils} appareil${v.appareils > 1 ? "s" : ""}` : ""}
          </option>
        ))}
        <option value={AUTRE}>Autre numéro…</option>
      </select>
      {autre && (
        <>
          <Input
            inputMode="numeric"
            placeholder={plateforme === "web" ? "29950184" : "809"}
            value={valeur}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
            aria-invalid={invalide}
          />
          <p className={`text-xs ${invalide ? "text-red-600" : "text-zinc-500"}`}>
            {invalide ? "Format refusé : " : "Format : "}
            {aideFormat(plateforme)}
          </p>
        </>
      )}
    </div>
  );
}
