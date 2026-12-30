/** Suivre une personne en direct sur la carte (30/12/2026). */

import { api } from "@/lib/api";
import type { Position } from "@/lib/deplacements";

export interface PersonneSuivie {
  nom: string;
  numero: string;
  organisation: string | null;
}

export interface LigneSuivi {
  id: string;
  personne: PersonneSuivie;
  suiveur: string;
  /** Ouvert par ce compte : lui seul peut rouvrir la carte. */
  aMoi: boolean;
  motif: string;
  debut: string;
  fin: string | null;
  enCours: boolean;
}

export interface EtatSuivi {
  id: string;
  debut: string;
  motif: string;
  personne: PersonneSuivie;
  curseur: string;
  positions: Position[];
}

export interface Trajet {
  personne: PersonneSuivie;
  du: string;
  au: string;
  incomplet: boolean;
  positions: Position[];
}

export async function fetchSuivis(page: number): Promise<{ total: number; pages: number; items: LigneSuivi[] }> {
  return (await api.get("/admin/deplacements", { params: { page } })).data;
}

export async function ouvrirSuivi(numero: string, motif: string): Promise<{ id: string; personne: PersonneSuivie }> {
  return (await api.post("/admin/deplacements", { numero, motif })).data;
}

export async function lireSuivi(id: string, curseur: string | null): Promise<EtatSuivi> {
  return (await api.get(`/admin/deplacements/${id}`, { params: curseur ? { curseur } : {} })).data;
}

export async function fetchTrajet(id: string, du: Date, au: Date): Promise<Trajet> {
  return (await api.get(`/admin/deplacements/${id}/trajet`, { params: { du: du.toISOString(), au: au.toISOString() } })).data;
}

export async function arreterSuivi(id: string) {
  await api.delete(`/admin/deplacements/${id}`);
}
