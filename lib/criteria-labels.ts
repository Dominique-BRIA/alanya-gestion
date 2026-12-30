import { libelleTypeCompte } from '@/lib/type-compte';
import { ACCOUNT_TYPE_LABELS, VERIFICATION_LABELS } from '@/lib/account-labels';
import type {
  BroadcastCriteria,
  BroadcastCriteriaField,
  BroadcastCriteriaOp,
  BroadcastCondition,
} from '@/types';

const FIELD_LABELS: Record<BroadcastCriteriaField, string> = {
  idPays: 'Pays',
  idCompany: 'Entreprise',
  idAgence: 'Unité',
  idService: 'Service',
  type_compte: 'Type de compte',
  idVille: 'Ville',
  genre: 'Genre',
  age: 'Âge',
  account_type: 'Type de compte',
  verification_status: 'Vérification',
  created_at: 'Inscription',
  last_seen: 'Dernière activité',
  verified_until: 'Expiration vérif.',
  alanyaID: 'IDs Alanya',
  plateforme: 'Plateforme',
  build_android: 'Version Android',
  android_sans_version: 'Android, ancienne version',
};

const GENRE_LABELS: Record<string, string> = {
  homme: 'Hommes',
  femme: 'Femmes',
  autre: 'Autre',
  non_precise: 'Non précisé',
};

type Contexte = {
  countryName?: (id: number) => string | undefined;
  villeName?: (id: number) => string | undefined;
  companyName?: (id: number) => string | undefined;
};

export function formatCriteriaSummary(criteria: BroadcastCriteria | null | undefined, ctx?: Contexte): string {
  if (!criteria?.conditions?.length) return 'Tous les comptes actifs';
  return criteria.conditions
    .map((c) => formatCondition(c, ctx))
    .join(' · ');
}

function formatCondition(c: BroadcastCondition, ctx?: Contexte): string {
  const label = FIELD_LABELS[c.field] || c.field;
  if (c.field === 'idCompany' && c.op === 'eq') {
    const name = ctx?.companyName?.(Number(c.value));
    return name ? `${label} = ${name}` : `${label} n° ${c.value}`;
  }
  if (c.field === 'idAgence' || c.field === 'idService') {
    const n = Array.isArray(c.value) ? c.value.length : 1;
    return c.field === 'idAgence' ? `${n} unité(s)` : `${n} service(s)`;
  }
  if (c.field === 'type_compte' && c.op === 'eq') {
    return libelleTypeCompte(Number(c.value));
  }
  if (c.field === 'idPays' && c.op === 'eq') {
    const name = ctx?.countryName?.(Number(c.value));
    return name ? `${label} = ${name}` : `${label} = ${c.value}`;
  }
  if (c.field === 'idVille' && c.op === 'eq') {
    const name = ctx?.villeName?.(Number(c.value));
    return name ? `${label} = ${name}` : `${label} = ${c.value}`;
  }
  if (c.field === 'genre' && c.op === 'eq') {
    return GENRE_LABELS[String(c.value)] || String(c.value);
  }
  if (c.field === 'account_type' && c.op === 'eq') {
    return ACCOUNT_TYPE_LABELS[Number(c.value)] || String(c.value);
  }
  if (c.field === 'verification_status' && c.op === 'eq') {
    return `${label} : ${VERIFICATION_LABELS[Number(c.value)] || String(c.value)}`;
  }
  // Version des applications (09/12/2026).
  if (c.field === 'plateforme') {
    const noms: Record<string, string> = { android: 'Android', ios: 'iPhone', web: 'Site web' };
    const liste = Array.isArray(c.value) ? c.value : [c.value];
    return `${label} : ${liste.map((v) => noms[String(v)] ?? String(v)).join(', ')}`;
  }
  if (c.field === 'build_android') {
    const mot = c.op === 'before' ? 'plus ancienne que' : c.op === 'after' ? 'plus récente que' : '=';
    return `${label} ${mot} ${c.value}`;
  }
  if (c.field === 'android_sans_version') {
    return 'Téléphones Android d’ancienne version';
  }
  if (c.field === 'alanyaID' && c.op === 'in' && Array.isArray(c.value)) {
    return `${c.value.length} identifiant(s)`;
  }
  if (c.op === 'between' && Array.isArray(c.value)) {
    return `${label} entre ${c.value[0]} et ${c.value[1]}`;
  }
  if (c.op === 'lte' || c.op === 'gte' || c.op === 'lt' || c.op === 'gt') {
    const symbols: Record<string, string> = { lte: '≤', gte: '≥', lt: '<', gt: '>' };
    return `${label} ${symbols[c.op]} ${c.value}`;
  }
  if (c.op === 'before' || c.op === 'after') {
    const rel = (c.value as { relative?: string })?.relative;
    if (rel) {
      const jours = /^-(\d+)\s*days?$/.exec(rel)?.[1];
      return jours
        ? `${label} ${c.op === 'before' ? 'avant' : 'après'} il y a ${jours} jour(s)`
        : `${label} ${c.op === 'before' ? 'avant' : 'après'} ${rel}`;
    }
    // Les dates relatives reviennent GELÉES du serveur (estimation, historique).
    const abs = (c.value as { absolute?: string })?.absolute;
    if (abs) return `${label} ${c.op === 'before' ? 'avant le' : 'après le'} ${new Date(abs).toLocaleDateString('fr-FR')}`;
  }
  return `${label} ${c.op} ${JSON.stringify(c.value)}`;
}

export type { BroadcastCriteriaField, BroadcastCriteriaOp, BroadcastCondition };
