/**
 * Enseignes de l'API développeur — la file des demandes et les décisions
 * (19/12/2026). Les règles (qui passe d'où à où, motif requis) sont celles du
 * serveur : `backend-alanya/src/lib/developer/etat-enseigne.ts`.
 */

import { api } from '@/lib/api';

export type StatutEnseigne = 'en_attente' | 'active' | 'refusee' | 'suspendue';
export type DecisionEnseigne = 'valider' | 'refuser' | 'suspendre' | 'reactiver';

export interface EnseigneRow {
  id: string;
  nom: string;
  /** Le numéro Alanya de l'enseigne : l'expéditeur de ses messages. */
  numero: string;
  /** L'API écrit avec le numéro de la personne, et lit ses discussions à deux. */
  numeroExistant?: boolean;
  statut: StatutEnseigne;
  motif: string | null;
  creeLe: string;
  decideLe: string | null;
  decidePar: string | null;
  /** console | partenaires */
  decideDepuis: string | null;
  clesActives: number;
  webhook: boolean;
  appels30j: number;
  proprietaire: {
    id: string;
    nom: string | null;
    numero: string;
    email: string | null;
    entreprise: { id: number; nom: string } | null;
  };
}

export interface EnseignesPage {
  enseignes: EnseigneRow[];
  total: number;
  page: number;
  parPage: number;
  /**
   * Les compteurs par état. ⚠️ Clés en camelCase : `snakeToCamel` (lib/api.ts)
   * change `en_attente` en `enAttente`. Les VALEURS de `statut`, elles, ne
   * sont pas touchées.
   */
  parStatut: { enAttente: number; active: number; refusee: number; suspendue: number };
}

export async function fetchEnseignes(statut: StatutEnseigne | 'toutes', q: string, page = 1): Promise<EnseignesPage> {
  const res = await api.get('/admin/enseignes', {
    params: { ...(statut !== 'toutes' ? { statut } : {}), ...(q.trim() ? { q: q.trim() } : {}), page },
  });
  return res.data as EnseignesPage;
}

export async function decideEnseigne(id: string, decision: DecisionEnseigne, motif?: string) {
  const res = await api.post(`/admin/enseignes/${id}/decision`, { decision, ...(motif ? { motif } : {}) });
  return res.data as { id: string; statut: StatutEnseigne };
}
