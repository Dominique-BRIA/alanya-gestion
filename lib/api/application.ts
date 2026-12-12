import { api } from '@/lib/api';
import type { BroadcastCriteria } from '@/types';

/**
 * LA PAGE « APPLICATION » ET LES FENÊTRES (09/12/2026).
 *
 * Le serveur : `backend-alanya/src/lib/gestion/application.ts`. Le numéro de
 * construction (build) est un entier qui ne fait que croître : celui de la
 * CI pour le téléphone, la minute de construction pour le site.
 */

export type Plateforme = 'android' | 'ios' | 'web';

export interface ReglagesApplication {
  buildMinAndroid: number | null;
  buildMinIos: number | null;
  buildMinWeb: number | null;
  refuserSansVersion: boolean;
  lienPlayStore: string | null;
  /** La fiche App Store de la version iPhone (11/12/2026). */
  lienAppStore?: string | null;
  messageMiseAJour: string | null;
  /** Numéros Alanya ouverts sur plusieurs téléphones à la fois (12/12/2026). */
  comptesTest?: string[];
}

export interface ApkDepose {
  fichier: string;
  build: number;
  version: string | null;
  taille: number;
  sha256: string;
  deposeLe: string;
  /** La version 32 bits des anciens téléphones, du même numéro (10/12/2026). */
  ancien?: { fichier: string; taille: number; sha256: string } | null;
}

export interface LigneVersion {
  plateforme: Plateforme;
  build: number | null;
  appareils: number;
  comptes: number;
}

/** Une version déjà vue (ou l'APK publiée), pour les listes déroulantes (11/12/2026). */
export interface VersionConnue {
  plateforme: Plateforme;
  build: number;
  libelle: string;
  appareils: number;
  comptes: number;
  dernierVu: string | null;
  publiee: boolean;
}

export interface StatPlateforme {
  plateforme: Plateforme;
  appareils: number;
  comptes: number;
  derniere: number | null;
  aJour: number;
  versions: (VersionConnue & { part: number })[];
}

export interface CompteSurVersion {
  id: string;
  nom: string;
  numero: string;
  appareil: string;
  vuLe: string;
}

export interface EtatApplication {
  reglages: ReglagesApplication;
  apk: ApkDepose | null;
  versions: { jours: number; versions: LigneVersion[]; androidSansVersion: number };
  connues?: VersionConnue[];
  statistiques?: StatPlateforme[];
  lienTelechargement: string;
}

export async function fetchComptesSurVersion(
  plateforme: Plateforme,
  build: number,
  page = 1,
): Promise<{ total: number; page: number; pages: number; comptes: CompteSurVersion[] }> {
  const res = await api.get('/admin/application/versions', { params: { plateforme, build, page } });
  return res.data;
}

export async function fetchApplication(): Promise<EtatApplication> {
  const res = await api.get('/admin/application');
  return res.data as EtatApplication;
}

export async function updateReglagesApplication(
  payload: Partial<ReglagesApplication>,
): Promise<ReglagesApplication> {
  const res = await api.put('/admin/application', payload);
  return res.data as ReglagesApplication;
}

/** Dépose l'APK (multipart), avec la progression de l'envoi en pourcentage. */
export async function uploadApk(
  fichier: File,
  champs: { build?: string; version?: string; ancien?: boolean },
  onProgress?: (pourcent: number) => void,
): Promise<ApkDepose> {
  const form = new FormData();
  form.append('fichier', fichier);
  if (champs.build?.trim()) form.append('build', champs.build.trim());
  if (champs.version?.trim()) form.append('version', champs.version.trim());
  if (champs.ancien) form.append('variante', 'ancien');
  const res = await api.post('/admin/application/apk', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    // Un APK fait plusieurs dizaines de Mo : le délai de 30 s ne suffit pas.
    timeout: 15 * 60_000,
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
    },
  });
  return res.data as ApkDepose;
}

/* ══════════════ Fenêtres ══════════════ */

export type ActionBouton = 'fermer' | 'lien' | 'mise_a_jour';
export type Frequence = 'une_fois' | 'chaque_demarrage';

export interface Fenetre {
  id: number;
  titre: string;
  texte: string;
  boutonLibelle: string | null;
  boutonAction: ActionBouton;
  boutonLien: string | null;
  /** Le second bouton (11/12/2026) : action nulle = pas de second bouton. */
  bouton2Libelle?: string | null;
  bouton2Action?: ActionBouton | null;
  bouton2Lien?: string | null;
  plateformes: Plateforme[];
  buildMin: number | null;
  buildMax: number | null;
  criteres: BroadcastCriteria | null;
  debut: string | null;
  fin: string | null;
  frequence: Frequence;
  active: boolean;
  creePar: string | null;
  creeLe: string;
  majLe: string;
  vues: number;
}

export type FenetreSaisie = Omit<Fenetre, 'id' | 'creePar' | 'creeLe' | 'majLe' | 'vues'>;

export async function fetchFenetres(): Promise<Fenetre[]> {
  const res = await api.get('/admin/fenetres');
  return (res.data as { fenetres: Fenetre[] }).fenetres;
}

export async function createFenetre(payload: FenetreSaisie): Promise<Fenetre> {
  const res = await api.post('/admin/fenetres', payload);
  return res.data as Fenetre;
}

export async function updateFenetre(id: number, payload: FenetreSaisie): Promise<Fenetre> {
  const res = await api.put(`/admin/fenetres/${id}`, payload);
  return res.data as Fenetre;
}

export async function deleteFenetre(id: number): Promise<void> {
  await api.delete(`/admin/fenetres/${id}`);
}
