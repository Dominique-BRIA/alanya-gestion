/** Les calculs de la carte en direct, sans carte : ils se vérifient seuls. */

export interface Position {
  lat: number;
  lon: number;
  le: string;
}

const RAYON_TERRE_M = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** La distance à vol d'oiseau entre deux positions, en mètres. */
export function distanceM(a: Position, b: Position): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * RAYON_TERRE_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Au-delà, on ne sait pas par où la personne est passée : le trait devient pointillé. */
export const TROU_MS = 15 * 60_000;

export interface Troncon {
  sur: boolean;
  points: Position[];
}

/** Découpe un trajet : traits pleins là où il est suivi, pointillés dans les trous. */
export function troncons(positions: Position[]): Troncon[] {
  const sortie: Troncon[] = [];
  let courant: Position[] = positions.length > 0 ? [positions[0]] : [];
  for (let i = 1; i < positions.length; i++) {
    const avant = positions[i - 1];
    const p = positions[i];
    if (Date.parse(p.le) - Date.parse(avant.le) > TROU_MS) {
      if (courant.length > 1) sortie.push({ sur: true, points: courant });
      sortie.push({ sur: false, points: [avant, p] });
      courant = [p];
    } else {
      courant.push(p);
    }
  }
  if (courant.length > 1) sortie.push({ sur: true, points: courant });
  return sortie;
}

export const longueurM = (positions: Position[]) =>
  positions.reduce((s, p, i) => (i === 0 ? 0 : s + distanceM(positions[i - 1], p)), 0);

export function texteDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;
}

/** Ajoute des relevés, à leur place : un téléphone revenu en ligne en envoie d'anciens. */
export function ajouter(connues: Position[], neuves: Position[], max = 5000): Position[] {
  if (neuves.length === 0) return connues;
  const vues = new Set(connues.map((p) => p.le));
  const toutes = [...connues, ...neuves.filter((p) => !vues.has(p.le))];
  return toutes.sort((a, b) => Date.parse(a.le) - Date.parse(b.le)).slice(-max);
}

/** Pendant un suivi le téléphone relève toutes les 20 secondes : deux minutes sans rien, c'est un silence. */
export const SILENCE_MS = 120_000;

export function anciennete(le: string, maintenant: number): { recente: boolean; texte: string } {
  const ms = Math.max(0, maintenant - Date.parse(le));
  const min = Math.floor(ms / 60_000);
  const texte =
    ms < 30_000
      ? "à l'instant"
      : min < 1
        ? "il y a moins d'une minute"
        : min < 60
          ? `il y a ${min} min`
          : min < 48 * 60
            ? `il y a ${Math.floor(min / 60)} h`
            : `il y a ${Math.floor(min / 1440)} jours`;
  return { recente: ms < SILENCE_MS, texte };
}
