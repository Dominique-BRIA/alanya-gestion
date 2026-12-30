import { describe, expect, it } from "vitest";
import type { ResultatEmpreinte } from "@/lib/api/empreintes";
import { enBlocs, sectionsRapport } from "@/lib/empreinte";
import { rapportPdf } from "@/lib/rapport-empreinte-pdf";

const code = "3f9a0c1e77b24d5588aa99bbccddeeff";
const r: ResultatEmpreinte = {
  id: 7,
  statut: "autorisee",
  motif: "Contrôle interne → نص 中文",
  demandeur: "Première personne",
  deMoi: true,
  creeLe: "2026-12-30T10:00:00Z",
  expireLe: "2027-01-02T10:00:00Z",
  empreinteVisible: code,
  empreinteCachee: code.replace("3", "4"),
  comparaison: "differentes",
  fichier: { nom: "a".repeat(180) + ".pdf", nature: "pdf", taille: 2_500_000, sha256: "f".repeat(64) },
  decideur: "Seconde personne",
  decideLe: "2026-12-30T11:00:00Z",
  motifRefus: null,
  peutDecider: false,
  peutConsulter: true,
  resultat: {
    visible: { empreinte: code, connue: true, geste: "PARTAGE", date: "2026-12-29T10:00:00Z", appareil: "Android", ip: "192.0.2.1", document: "d1", compte: { nom: "Compte", numero: "12345678", email: null, organisation: null }, expediteur: null },
    cachee: { empreinte: code.replace("3", "4"), connue: false },
  },
  reserve: "Ce résultat ne prouve pas qui a diffusé le document.",
  demandeMachine: { ip: "192.0.2.2", navigateur: "Firefox", systeme: "Windows" },
  editePar: "Première personne",
  editeLe: "2026-12-30T12:00:00Z",
  acces: Array.from({ length: 60 }, (_, i) => ({ id: i, demandeId: 7, nom: "Première personne", email: "a@example.org", geste: "consultation" as const, ip: "192.0.2.2", navigateur: "Firefox", systeme: "Windows", date: "2026-12-30T12:00:00Z" })),
};

describe("rapport d'empreinte", () => {
  it("met l'empreinte en blocs de quatre", () => {
    expect(enBlocs(code)).toBe("3F9A 0C1E 77B2 4D55 88AA 99BB CCDD EEFF");
    expect(enBlocs(null)).toBe("");
  });
  it("contient les deux copies, la réserve et le journal", () => {
    const titres = sectionsRapport(r).map((s) => s.titre);
    expect(titres).toContain("Copie désignée par l'empreinte visible");
    expect(titres).toContain("Copie désignée par l'empreinte cachée");
    expect(titres.at(-1)).toBe("Journal des accès");
  });
  it("écrit un PDF de plusieurs pages, même avec des lettres hors de l'alphabet latin", async () => {
    const octets = await rapportPdf(r);
    const { PDFDocument } = await import("pdf-lib");
    expect((await PDFDocument.load(octets)).getPageCount()).toBeGreaterThan(1);
    if (process.env.SORTIE_PDF) (await import("node:fs")).writeFileSync(process.env.SORTIE_PDF, octets);
  });
});
