"use client";

import { Download, ShoppingBag, Smartphone } from "lucide-react";
import type { PreviewLang } from "./types";

/**
 * L'APERÇU DES FENÊTRES DE DÉMARRAGE ET DE LA MISE À JOUR OBLIGATOIRE
 * (11/12/2026, demande du user : « comme pour les messages de bienvenue »).
 *
 * Miroir de `demarrage_application.dart` (Alanya, mobile) :
 *   - une fenêtre = `AlertDialog` Material 3 au-dessus de l'accueil : titre,
 *     texte, boutons alignés à droite — le premier bouton en plein
 *     (`FilledButton`), le second en texte (`TextButton`), à sa gauche ;
 *   - une seule action autre que « Fermer » : l'application ajoute d'office
 *     un bouton « Fermer » à gauche ;
 *   - la mise à jour obligatoire = un écran plein, qu'on ne quitte pas.
 *
 * Les libellés par défaut sont ceux du catalogue de l'application, dans la
 * langue choisie au-dessus de l'aperçu ; le titre et le texte, eux, sont tels
 * que saisis (une fenêtre n'est pas traduite).
 */

export type ActionFenetre = "fermer" | "lien" | "mise_a_jour";

export interface BoutonApercu {
  libelle: string | null;
  action: ActionFenetre;
}

const LIBELLES: Record<string, Record<PreviewLang, string>> = {
  ok: { fr: "D'accord", en: "OK", zh: "好的" },
  fermer: { fr: "Fermer", en: "Close", zh: "关闭" },
  ouvrir: { fr: "Ouvrir", en: "Open", zh: "打开" },
  maj: { fr: "Mettre à jour", en: "Update", zh: "更新" },
  plusTard: { fr: "Plus tard", en: "Later", zh: "稍后" },
  majTitre: { fr: "Mise à jour nécessaire", en: "Update required", zh: "需要更新" },
  majTexte: {
    fr: "Cette version d'Alanya Work n'est plus prise en charge. Installez la dernière version pour continuer : vos messages restent sur votre téléphone.",
    en: "This version of Alanya Work is no longer supported. Install the latest version to continue: your messages stay on your phone.",
    zh: "此版本的 Alanya Work 已不再受支持。请安装最新版本以继续：您的消息仍保留在手机上。",
  },
  telecharger: { fr: "Télécharger la mise à jour", en: "Download the update", zh: "下载更新" },
  playStore: { fr: "Ouvrir le Play Store", en: "Open the Play Store", zh: "打开 Play 商店" },
}

const lib = (cle: keyof typeof LIBELLES, lang: PreviewLang) => LIBELLES[cle][lang] ?? LIBELLES[cle].fr;

/** Le libellé affiché : celui saisi, sinon celui que l'application met d'office. */
export function libelleBouton(b: BoutonApercu, lang: PreviewLang, second = false): string {
  const saisi = b.libelle?.trim();
  if (saisi) return saisi;
  if (b.action === "lien") return lib("ouvrir", lang);
  if (b.action === "mise_a_jour") return lib("maj", lang);
  return lib(second ? "plusTard" : "ok", lang);
}

/** L'accueil, en fond flouté : de quoi situer la fenêtre, sans détail. */
function FondAccueil() {
  return (
    <div className="absolute inset-0" style={{ backgroundColor: "var(--app-surface)" }}>
      <div className="flex h-[56px] items-center px-4 text-[20px] font-medium" style={{ color: "var(--app-on-surface)" }}>
        Alanya Work
      </div>
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <div className="h-[46px] w-[46px] rounded-full" style={{ backgroundColor: "var(--app-surface-subtle)" }} />
          <div className="flex-1 space-y-2">
            <div className="h-[11px] w-1/2 rounded" style={{ backgroundColor: "var(--app-surface-subtle)" }} />
            <div className="h-[9px] w-4/5 rounded" style={{ backgroundColor: "var(--app-surface-muted)" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FenetrePreview({
  titre,
  texte,
  boutons,
  lang,
}: {
  titre: string;
  texte: string;
  /** Un ou deux boutons, le premier en tête. */
  boutons: BoutonApercu[];
  lang: PreviewLang;
}) {
  const [premier, second] = boutons;
  // Ce que l'application affiche réellement, de gauche à droite.
  const secondaire = second
    ? libelleBouton(second, lang, true)
    : premier && premier.action !== "fermer"
      ? lib("fermer", lang)
      : null;
  const principal = premier ? libelleBouton(premier, lang) : lib("ok", lang);

  return (
    <div className="relative flex-1">
      <FondAccueil />
      <div className="absolute inset-0 bg-black/50" />
      <div className="absolute inset-0 flex items-center justify-center px-[40px]">
        <div
          className="w-full rounded-[28px] px-6 pb-[18px] pt-6 shadow-xl"
          style={{ backgroundColor: "var(--app-surface-muted)", color: "var(--app-on-surface)" }}
        >
          <div className="mb-4 text-[24px] leading-[32px]">{titre.trim() || "Titre de la fenêtre"}</div>
          <div
            className="max-h-[360px] overflow-hidden whitespace-pre-line text-[14px] leading-[20px]"
            style={{ color: "var(--app-on-surface-variant)" }}
          >
            {texte.trim() || "Le texte de la fenêtre s'affiche ici."}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
            {secondaire && (
              <span className="rounded-full px-3 py-[10px] text-[14px] font-medium" style={{ color: "var(--app-primary)" }}>
                {secondaire}
              </span>
            )}
            <span
              className="rounded-full px-6 py-[10px] text-[14px] font-medium"
              style={{ backgroundColor: "var(--app-primary)", color: "var(--app-on-primary)" }}
            >
              {principal}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** L'écran plein de la mise à jour obligatoire (`MiseAJourObligatoireScreen`). */
export function MiseAJourPreview({
  message,
  playStore,
  lang,
}: {
  message: string;
  /** Un lien Play Store est réglé : il passe en premier, le téléchargement en second. */
  playStore: boolean;
  lang: PreviewLang;
}) {
  return (
    <div
      className="flex flex-1 flex-col justify-center px-6"
      style={{ backgroundColor: "var(--app-surface)", color: "var(--app-on-surface)" }}
    >
      <Smartphone className="mx-auto h-16 w-16" style={{ color: "var(--app-primary)" }} strokeWidth={1.6} />
      <div className="mt-6 text-center text-[24px] leading-[32px]">{lib("majTitre", lang)}</div>
      <div className="mt-3 whitespace-pre-line text-center text-[14px] leading-[20px]" style={{ color: "var(--app-on-surface-variant)" }}>
        {message.trim() || lib("majTexte", lang)}
      </div>
      <div className="mt-8 space-y-3">
        {playStore && (
          <div
            className="flex items-center justify-center gap-2 rounded-full py-[11px] text-[14px] font-medium"
            style={{ backgroundColor: "var(--app-primary)", color: "var(--app-on-primary)" }}
          >
            <ShoppingBag className="h-[18px] w-[18px]" /> {lib("playStore", lang)}
          </div>
        )}
        <div
          className="flex items-center justify-center gap-2 rounded-full py-[11px] text-[14px] font-medium"
          style={
            playStore
              ? { border: "1px solid var(--app-outline)", color: "var(--app-primary)" }
              : { backgroundColor: "var(--app-primary)", color: "var(--app-on-primary)" }
          }
        >
          <Download className="h-[18px] w-[18px]" /> {lib("telecharger", lang)}
        </div>
      </div>
    </div>
  );
}
