import { api, API_BASE } from '@/lib/api';

/**
 * LES LOGOS DE FÊTE DU SITE (10/12/2026).
 *
 * Le serveur : `backend-alanya/src/lib/gestion/logos.ts`. Le site seulement :
 * le téléphone n'est pas concerné (décision du user).
 */

export interface LogoSite {
  id: string;
  nom: string;
  url: string;
  taille: number;
  actif: boolean;
  debut: string | null;
  fin: string | null;
  creeLe: string;
}

export interface EtatLogos {
  logos: LogoSite[];
  /** L'adresse du logo affiché en ce moment par le site ; `null` : le logo habituel. */
  enVigueur: string | null;
}

/** L'adresse complète d'une image servie par l'API (`/api/app/logo/…`). */
export function urlImage(chemin: string): string {
  return `${API_BASE.replace(/\/api\/?$/, '')}${chemin}`;
}

export async function fetchLogos(): Promise<EtatLogos> {
  const res = await api.get('/admin/logos');
  return res.data as EtatLogos;
}

export async function uploadLogo(image: Blob, nom: string): Promise<LogoSite> {
  const form = new FormData();
  form.append('fichier', image, 'logo.webp');
  form.append('nom', nom);
  const res = await api.post('/admin/logos', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return res.data as LogoSite;
}

export async function updateLogo(
  id: string,
  patch: Partial<Pick<LogoSite, 'nom' | 'actif' | 'debut' | 'fin'>>,
): Promise<LogoSite> {
  const res = await api.put(`/admin/logos/${id}`, patch);
  return res.data as LogoSite;
}

export async function deleteLogo(id: string): Promise<void> {
  await api.delete(`/admin/logos/${id}`);
}

/** Le côté de l'image envoyée : le plus grand logo du site fait 96 px, ×2 pour les écrans fins. */
export const COTE_LOGO = 256;

/**
 * RÉDUIT L'IMAGE AVANT L'ENVOI : un carré de 256 px, au format WebP.
 *
 * Un logo de 1,6 Mo en ressort à quelques dizaines de Ko. C'est ce poids que
 * chaque navigateur téléchargera — une seule fois. Une image qui n'est pas
 * carrée est recadrée au centre.
 */
export async function reduireImage(fichier: File): Promise<Blob> {
  const bitmap = await createImageBitmap(fichier);
  const cote = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = COTE_LOGO;
  canvas.height = COTE_LOGO;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Ce navigateur ne sait pas réduire l’image.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    bitmap,
    (bitmap.width - cote) / 2,
    (bitmap.height - cote) / 2,
    cote,
    cote,
    0,
    0,
    COTE_LOGO,
    COTE_LOGO,
  );
  bitmap.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.86));
  if (!blob || blob.type !== 'image/webp') {
    throw new Error('Ce navigateur ne sait pas produire une image WebP : utilisez Chrome, Edge ou Firefox.');
  }
  return blob;
}
