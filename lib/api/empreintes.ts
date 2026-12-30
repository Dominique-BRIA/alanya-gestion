/**
 * Vérification d'empreintes, à deux personnes (30/12/2026). Les règles sont
 * celles du serveur : `backend-alanya/src/lib/gestion/empreintes.ts`.
 */

import { api } from "@/lib/api";

export type StatutDemande = "en_attente" | "autorisee" | "refusee" | "expiree";
export type Comparaison =
  | "concordantes"
  | "differentes"
  | "cachee_seule"
  | "visible_seule"
  | "cachee_illisible"
  | "cachee_absente";
export type GesteAcces = "demande" | "autorisation" | "refus" | "consultation" | "rapport";

export interface DemandeEmpreinte {
  id: number;
  statut: StatutDemande;
  motif: string;
  demandeur: string;
  deMoi: boolean;
  creeLe: string;
  expireLe: string;
  empreinteVisible: string | null;
  empreinteCachee: string | null;
  comparaison: Comparaison;
  fichier: { nom: string; nature: string; taille: number; sha256: string } | null;
  decideur: string | null;
  decideLe: string | null;
  motifRefus: string | null;
  peutDecider: boolean;
  peutConsulter: boolean;
}

export interface TraceEmpreinte {
  empreinte: string;
  connue: boolean;
  geste?: string;
  date?: string;
  appareil?: string | null;
  ip?: string | null;
  document?: string;
  compte?: { nom: string; numero: string; email: string | null; organisation: string | null };
  expediteur?: { nom: string; numero: string } | null;
}

export interface AccesEmpreinte {
  id: number;
  demandeId: number;
  nom: string;
  email: string | null;
  geste: GesteAcces;
  ip: string | null;
  navigateur: string | null;
  systeme: string | null;
  date: string;
  empreinte?: string | null;
}

export interface ResultatEmpreinte extends DemandeEmpreinte {
  resultat: { visible: TraceEmpreinte | null; cachee: TraceEmpreinte | null };
  reserve: string;
  demandeMachine: { ip: string | null; navigateur: string | null; systeme: string | null };
  editePar: string;
  editeLe: string;
  acces: AccesEmpreinte[];
}

interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export async function fetchDemandes(page: number): Promise<Page<DemandeEmpreinte>> {
  return (await api.get("/admin/empreintes", { params: { page, limit: 20 } })).data;
}

export async function fetchJournal(page: number): Promise<Page<AccesEmpreinte>> {
  return (await api.get("/admin/empreintes/journal", { params: { page, limit: 50 } })).data;
}

export async function creerDemande(
  v: { motif: string; empreinte: string; fichier: File | null },
  onProgress?: (pct: number) => void,
): Promise<DemandeEmpreinte> {
  if (!v.fichier) {
    return (await api.post("/admin/empreintes", { motif: v.motif, empreinte: v.empreinte })).data;
  }
  // Le fichier part en corps brut : le serveur le lit au fil de l'eau, sans le garder.
  const res = await api.post("/admin/empreintes", v.fichier, {
    headers: {
      "Content-Type": "application/octet-stream",
      "X-Motif": encodeURIComponent(v.motif),
      "X-Empreinte": encodeURIComponent(v.empreinte),
      "X-Nom-Fichier": encodeURIComponent(v.fichier.name),
    },
    timeout: 15 * 60_000,
    onUploadProgress: (e) => {
      if (e.total) onProgress?.(Math.round((e.loaded * 100) / e.total));
    },
  });
  return res.data;
}

export async function deciderDemande(v: { id: number; autoriser: boolean; motif?: string }): Promise<DemandeEmpreinte> {
  return (await api.post(`/admin/empreintes/${v.id}/decision`, { autoriser: v.autoriser, motif: v.motif })).data;
}

export async function lireResultat(id: number): Promise<ResultatEmpreinte> {
  return (await api.get(`/admin/empreintes/${id}`)).data;
}

export async function lireRapport(id: number): Promise<ResultatEmpreinte> {
  return (await api.post(`/admin/empreintes/${id}/rapport`)).data;
}
