import type { ResultatEmpreinte } from "@/lib/api/empreintes";
import { sectionsRapport } from "@/lib/empreinte";

/**
 * Le rapport de vérification, en PDF noir et blanc, sur A4.
 *
 * Il est écrit dans le navigateur : aucune copie ne reste sur le serveur, et le
 * téléchargement est déjà noté au journal (`POST …/rapport`).
 */
export async function rapportPdf(r: ResultatEmpreinte): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const gras = await doc.embedFont(StandardFonts.HelveticaBold);
  const noir = rgb(0, 0, 0);
  const gris = rgb(0.35, 0.35, 0.35);
  const [L, H, M] = [595, 842, 56];
  const COL = 150;
  type Police = typeof normal;

  // Helvetica ne connaît que Windows-1252 : un nom en arabe ou en chinois
  // ferait échouer tout le rapport.
  const propre = (s: string) =>
    Array.from(s.replace(/[\u202f\u2009]/g, " ").replace(/\s+/g, " "), (c) => {
      try {
        normal.encodeText(c);
        return c;
      } catch {
        return "?";
      }
    }).join("");

  let page = doc.addPage([L, H]);
  let y = H - M;
  const place = (h: number) => {
    if (y - h < M + 20) {
      page = doc.addPage([L, H]);
      y = H - M;
    }
  };
  const couper = (texte: string, police: Police, taille: number, largeur: number): string[] => {
    const lignes: string[] = [];
    let ligne = "";
    for (let mot of propre(texte).split(" ")) {
      // Un mot plus long que la ligne (un code, une adresse) se coupe.
      while (police.widthOfTextAtSize(mot, taille) > largeur) {
        let n = mot.length - 1;
        while (n > 1 && police.widthOfTextAtSize(mot.slice(0, n), taille) > largeur) n--;
        if (ligne) lignes.push(ligne);
        lignes.push(mot.slice(0, n));
        ligne = "";
        mot = mot.slice(n);
      }
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (police.widthOfTextAtSize(essai, taille) > largeur) {
        lignes.push(ligne);
        ligne = mot;
      } else ligne = essai;
    }
    if (ligne) lignes.push(ligne);
    return lignes;
  };
  const ecrire = (texte: string, o: { police?: Police; taille?: number; x?: number; largeur?: number; couleur?: typeof noir } = {}) => {
    const { police = normal, taille = 10, x = M, couleur = noir } = o;
    for (const l of couper(texte, police, taille, o.largeur ?? L - M - x)) {
      place(taille * 1.45);
      y -= taille * 1.45;
      page.drawText(l, { x, y, size: taille, font: police, color: couleur });
    }
  };

  ecrire("Rapport de vérification d'empreinte", { police: gras, taille: 18 });
  y -= 2;
  ecrire(`Alanya Work. Vérification n° ${r.id}, rapport édité par ${r.editePar} le ${new Date(r.editeLe).toLocaleString("fr-FR")}.`, { couleur: gris });

  for (const s of sectionsRapport(r)) {
    y -= 16;
    // Un titre ne reste pas seul en bas de page.
    place(48);
    ecrire(s.titre, { police: gras, taille: 12 });
    y -= 4;
    page.drawLine({ start: { x: M, y }, end: { x: L - M, y }, thickness: 0.6, color: noir });
    y -= 3;
    for (const [cle, valeur] of s.lignes ?? []) {
      place(16);
      const haut = y;
      const feuille = page;
      ecrire(valeur, { x: M + COL });
      feuille.drawText(propre(cle), { x: M, y: haut - 14.5, size: 10, font: normal, color: gris });
    }
    for (const t of s.textes ?? []) {
      y -= 2;
      ecrire(t);
    }
  }

  y -= 40;
  place(70);
  page.drawText("Signature du demandeur", { x: M, y, size: 10, font: normal, color: gris });
  page.drawText("Signature du second responsable", { x: L / 2 + 10, y, size: 10, font: normal, color: gris });

  const pages = doc.getPages();
  pages.forEach((p, i) =>
    p.drawText(propre(`Vérification n° ${r.id}, page ${i + 1} sur ${pages.length}`), { x: M, y: 32, size: 8, font: normal, color: gris }),
  );
  doc.setTitle(`Vérification d'empreinte n° ${r.id}`);
  doc.setProducer("Alanya Work");
  doc.setCreator("Alanya Work");
  return doc.save();
}

export function telecharger(octets: Uint8Array, nom: string) {
  const url = URL.createObjectURL(new Blob([octets as unknown as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
