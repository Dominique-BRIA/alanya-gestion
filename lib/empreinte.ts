import type { Comparaison, GesteAcces, ResultatEmpreinte, TraceEmpreinte } from "@/lib/api/empreintes";

/** « 3f9a0c1e… » → « 3F9A 0C1E … », comme sur le bord du document. */
export function enBlocs(code: string | null | undefined): string {
  return (code ?? "").toUpperCase().replace(/[^0-9A-F]/g, "").slice(0, 32).match(/.{1,4}/g)?.join(" ") ?? "";
}

export const LIBELLE_COMPARAISON: Record<Comparaison, string> = {
  concordantes: "L'empreinte visible et l'empreinte cachée sont identiques.",
  differentes: "L'empreinte visible et l'empreinte cachée sont différentes. Le document a pu être modifié : ne concluez rien sans autre élément.",
  cachee_seule: "Seule l'empreinte cachée a été lue dans le fichier. Aucune empreinte visible n'a été saisie.",
  visible_seule: "Seule l'empreinte visible a été saisie. Aucun fichier n'a été déposé pour la confirmer.",
  cachee_illisible: "Le fichier est protégé par un mot de passe : son empreinte cachée est illisible.",
  cachee_absente: "Le fichier ne contient pas d'empreinte cachée. Il a pu être recopié ou réenregistré.",
};

export const LIBELLE_GESTE_ACCES: Record<GesteAcces, string> = {
  demande: "Demande envoyée",
  autorisation: "Demande autorisée",
  refus: "Demande refusée",
  consultation: "Résultat consulté",
  rapport: "Rapport téléchargé",
};

const GESTE_COPIE: Record<string, string> = {
  CONSULTATION: "Consultation",
  TELECHARGEMENT: "Téléchargement",
  PARTAGE: "Partage",
  TRANSFERT: "Transfert",
};

export function tailleLisible(o: number): string {
  if (o < 1024) return `${o} octets`;
  if (o < 1024 * 1024) return `${Math.round(o / 1024)} Ko`;
  return `${(o / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

const date = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("fr-FR") : "Inconnue");

/** Ce que la base sait d'une copie, en couples libellé / valeur : l'écran et le rapport lisent les mêmes. */
export function lignesTrace(t: TraceEmpreinte): [string, string][] {
  if (!t.connue) return [["Empreinte", enBlocs(t.empreinte)], ["Résultat", "Aucune copie connue ne porte cette empreinte"]];
  return [
    ["Empreinte", enBlocs(t.empreinte)],
    ["Compte", `${t.compte?.nom ?? "Inconnu"}, numéro ${t.compte?.numero ?? "inconnu"}`],
    ["Adresse électronique", t.compte?.email ?? "Aucune"],
    ["Organisation", t.compte?.organisation ?? "Aucune"],
    ["Geste", GESTE_COPIE[t.geste ?? ""] ?? t.geste ?? "Inconnu"],
    ["Date", date(t.date)],
    ["Appareil", t.appareil ?? "Inconnu"],
    ["Adresse IP", t.ip ?? "Inconnue"],
    ["Expéditeur du document", t.expediteur ? `${t.expediteur.nom}, numéro ${t.expediteur.numero}` : "Inconnu"],
    ["Référence du document", t.document ?? "Inconnue"],
  ];
}

export type SectionRapport = { titre: string; lignes?: [string, string][]; textes?: string[] };

/** Le contenu du rapport, séparé de sa mise en page : il se teste sans PDF. */
export function sectionsRapport(r: ResultatEmpreinte): SectionRapport[] {
  const machine = [r.demandeMachine.systeme, r.demandeMachine.navigateur, r.demandeMachine.ip].filter(Boolean).join(", ");
  return [
    {
      titre: "La demande",
      lignes: [
        ["Numéro", String(r.id)],
        ["Motif", r.motif],
        ["Demandée par", r.demandeur],
        ["Demandée le", date(r.creeLe)],
        ["Depuis", machine || "Inconnu"],
        ["Autorisée par", r.decideur ?? "Inconnu"],
        ["Autorisée le", date(r.decideLe)],
      ],
    },
    {
      titre: "Le fichier vérifié",
      ...(r.fichier
        ? {
            lignes: [
              ["Nom", r.fichier.nom],
              ["Nature", r.fichier.nature],
              ["Taille", tailleLisible(r.fichier.taille)],
              ["Contrôle SHA-256", r.fichier.sha256],
            ] as [string, string][],
          }
        : { textes: ["Aucun fichier déposé."] }),
    },
    {
      titre: "Les empreintes",
      lignes: [
        ["Empreinte visible", enBlocs(r.empreinteVisible) || "Non saisie"],
        ["Empreinte cachée", enBlocs(r.empreinteCachee) || "Non lue"],
      ],
      textes: [LIBELLE_COMPARAISON[r.comparaison]],
    },
    ...(r.resultat.visible
      ? [{ titre: r.resultat.cachee ? "Copie désignée par l'empreinte visible" : "Copie désignée par l'empreinte", lignes: lignesTrace(r.resultat.visible) }]
      : []),
    ...(r.resultat.cachee ? [{ titre: "Copie désignée par l'empreinte cachée", lignes: lignesTrace(r.resultat.cachee) }] : []),
    { titre: "Portée de cette vérification", textes: [r.reserve] },
    {
      titre: "Journal des accès",
      textes: r.acces.map(
        (a) =>
          `${date(a.date)} : ${LIBELLE_GESTE_ACCES[a.geste] ?? a.geste}, ${a.nom}${a.email ? ` (${a.email})` : ""}, ` +
          [a.systeme, a.navigateur, a.ip].filter(Boolean).join(", "),
      ),
    },
  ];
}
