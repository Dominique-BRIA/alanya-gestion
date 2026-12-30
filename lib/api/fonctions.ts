/** Les fonctions données aux comptes de la console, en plus de leur rôle (30/12/2026). */

import { api } from "@/lib/api";

export type Fonction = "empreintes.demander" | "empreintes.autoriser" | "diffusions.valider" | "deplacements.suivre" | "acces.limite";

export interface CompteConsole {
  id: string;
  nom: string;
  numero: string;
  email: string | null;
  role: number;
  fonctions: Fonction[];
}

export async function fetchFonctions(): Promise<CompteConsole[]> {
  return (await api.get("/admin/fonctions")).data.comptes;
}

export async function ecrireFonctions(v: { id: string; fonctions: Fonction[] }) {
  await api.put(`/admin/users/${v.id}/fonctions`, { fonctions: v.fonctions });
}
