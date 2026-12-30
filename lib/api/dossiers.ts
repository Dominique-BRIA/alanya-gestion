/** Le suivi de dossier par l'API : ses clés, et les avis envoyés (30/12/2026). */

import { api } from "@/lib/api";

export interface CleDossier {
  id: string;
  nom: string;
  prefixe: string;
  actif: boolean;
  creeeLe: string;
  utiliseeLe: string | null;
}

export interface AvisDossier {
  id: string;
  evenement: "pris_en_charge" | "transfere" | "piece_manquante";
  reference: string | null;
  organisation: string;
  unite: string;
  service: string;
  versService: string | null;
  piece: string | null;
  destinataire: { nom: string; numero: string };
  cle: string | null;
  envoye: boolean;
  creeLe: string;
}

export async function fetchCles(): Promise<CleDossier[]> {
  return (await api.get("/admin/cles-plateforme")).data.cles;
}

export async function creerCle(nom: string): Promise<{ cle: CleDossier; secret: string }> {
  return (await api.post("/admin/cles-plateforme", { nom })).data;
}

export async function revoquerCle(id: string) {
  await api.delete(`/admin/cles-plateforme/${id}`);
}

export async function fetchAvis(page: number): Promise<{ total: number; pages: number; items: AvisDossier[] }> {
  return (await api.get("/admin/dossiers", { params: { page } })).data;
}

/** Ce que l'avis a dit à la personne, en une phrase. */
export function resumeAvis(a: Pick<AvisDossier, "evenement" | "service" | "versService" | "piece">): string {
  if (a.evenement === "pris_en_charge") return `Pris en charge au service ${a.service}`;
  if (a.evenement === "transfere") return `Transféré du service ${a.service} au service ${a.versService ?? ""}`;
  return `Pièce manquante : ${a.piece ?? ""}`;
}
