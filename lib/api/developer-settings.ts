import { DeveloperSettings } from '@/types';

export type ReglagesDeveloppeur = Pick<
  DeveloperSettings,
  'enseignesParPersonne' | 'nouveauNumero' | 'numeroExistant' | 'joursNonRecus'
>;
import { api } from '@/lib/api';

export async function fetchDeveloperSettings(): Promise<DeveloperSettings> {
  const res = await api.get('/admin/developer-settings');
  return res.data as DeveloperSettings;
}

/**
 * Change un ou plusieurs réglages de l'espace développeur ; les absents
 * gardent leur valeur. Réservé au super-admin côté serveur (`settings.write`).
 * Effet immédiat sur les créations suivantes.
 */
export async function updateDeveloperSettings(changements: Partial<ReglagesDeveloppeur>): Promise<DeveloperSettings> {
  const res = await api.put('/admin/developer-settings', changements);
  return res.data as DeveloperSettings;
}
