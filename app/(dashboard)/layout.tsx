"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  Users,
  UsersRound,
  Video,
  Image as ImageIcon,
  Settings,
  MapPin,
  Route,
  LogOut,
  ChevronLeft,
  Menu,
  Megaphone,
  UserCircle,
  HandHeart,
  Eraser,
  HeartPulse,
  ScrollText,
  Flag,
  BadgeCheck,
  Store,
  Sticker,
  Smartphone,
  Sparkles,
  PanelTop,
  Fingerprint,
  KeyRound,
  FolderOpen,
  Navigation,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AdminAlerts } from "@/components/layout/AdminAlerts";
import { cn } from "@/lib/utils";
import { isAuthenticated, adminLogout, getAdminUser } from "@/lib/auth";
import { usePermissions } from "@/hooks/usePermissions";
import { useEffect, useState } from "react";

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

/**
 * La navigation se filtre sur les mêmes permissions que les routes du serveur,
 * lues depuis `/admin/me`. Une entrée qui mènerait à une page répondant 403
 * apprend à l'équipe à ignorer les erreurs — mieux vaut ne pas l'afficher.
 *
 * LE MENU EN RUBRIQUES (10/12/2026, demande du user) : vingt-deux entrées à
 * plat devenaient difficiles à parcourir. Chaque rubrique a un titre ; menu
 * replié, un trait les sépare. Une rubrique dont aucune entrée n'est permise
 * disparaît avec ses entrées.
 */
type EntreeNav = { href: string; label: string; icon: typeof LayoutDashboard; permission: string };

const rubriquesNav: { titre: string; entrees: EntreeNav[] }[] = [
  {
    titre: "Vue d'ensemble",
    entrees: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "stats.read" },
      { href: "/analytics", label: "Analytics", icon: BarChart3, permission: "stats.read" },
      // Sur `stats.read` plutôt qu'une permission dédiée : créer une permission
      // aurait imposé une migration et une reconfiguration de tous les rôles pour
      // une page en lecture seule, qui n'expose que des compteurs et des messages
      // d'erreur techniques — rien qu'un lecteur de statistiques ne puisse voir.
      { href: "/sante", label: "Santé du service", icon: HeartPulse, permission: "stats.read" },
      // Lisible par tout administrateur, délibérément : un journal que seul son
      // lecteur le plus puissant peut consulter ne protège personne de lui.
      { href: "/audit", label: "Activité admin", icon: ScrollText, permission: "audit.read" },
    ],
  },
  {
    titre: "Comptes",
    entrees: [
      { href: "/users", label: "Utilisateurs", icon: Users, permission: "users.read" },
      // Pas de facturation : la facturation grand public est exclue d'Alanya Work
      // (décision du 15/10/2026). Le badge « vérifié », lui, est au menu.
      { href: "/verifications", label: "Vérifications", icon: BadgeCheck, permission: "verifications.read" },
      // Les enseignes de l'API développeur : valider, refuser, suspendre (19/12/2026).
      { href: "/enseignes", label: "Enseignes", icon: Store, permission: "enseignes.read" },
      // Qui peut vérifier une empreinte, qui valide une diffusion (30/12/2026).
      { href: "/roles", label: "Fonctions", icon: KeyRound, permission: "fonctions.write" },
      { href: "/groups", label: "Groupes", icon: UsersRound, permission: "groups.read" },
      { href: "/meetings", label: "Réunions", icon: Video, permission: "meetings.read" },
    ],
  },
  {
    titre: "Communication",
    entrees: [
      { href: "/broadcasts", label: "Diffusions", icon: Megaphone, permission: "broadcasts.read" },
      { href: "/fenetres", label: "Fenêtres", icon: PanelTop, permission: "broadcasts.read" },
      { href: "/welcome", label: "Bienvenue", icon: HandHeart, permission: "welcome.read" },
      // Les avis envoyés par l'API au nom des organisations (30/12/2026).
      { href: "/dossiers", label: "Suivi de dossier", icon: FolderOpen, permission: "dossiers.read" },
    ],
  },
  {
    titre: "Contenus et modération",
    entrees: [
      { href: "/medias", label: "Médias", icon: ImageIcon, permission: "media.read" },
      { href: "/empreintes", label: "Empreintes", icon: Fingerprint, permission: "empreintes.read" },
      { href: "/reports", label: "Signalements", icon: Flag, permission: "reports.read" },
      // Catalogue officiel : lecture par tout administrateur (stickers.read) ;
      // l'écriture, la publication et la modération gardent leurs permissions
      // propres, vérifiées par chaque page et par le serveur.
      { href: "/stickers", label: "Stickers", icon: Sticker, permission: "stickers.read" },
      // Gardée sur une permission d'écriture, à dessein : la page était réservée au
      // super-admin, et la lecture seule des purges ne suffisait pas à l'ouvrir.
      { href: "/purges", label: "Purges", icon: Eraser, permission: "purges.settings" },
    ],
  },
  {
    titre: "Déplacements",
    entrees: [
      // Suivre une personne en direct sur la carte (30/12/2026, A11).
      { href: "/deplacements", label: "Suivi en direct", icon: Navigation, permission: "deplacements.read" },
      { href: "/trips", label: "Trajets", icon: Route, permission: "trips.read" },
      { href: "/geolocation", label: "Géolocalisation", icon: MapPin, permission: "stats.read" },
    ],
  },
  {
    titre: "Application et réglages",
    entrees: [
      { href: "/application", label: "Application", icon: Smartphone, permission: "settings.read" },
      { href: "/logos", label: "Logos du site", icon: Sparkles, permission: "settings.read" },
      { href: "/settings", label: "Paramètres", icon: Settings, permission: "settings.read" },
      { href: "/profile", label: "Mon profil", icon: UserCircle, permission: "profile.read" },
    ],
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { can } = usePermissions();
  // Avant tout retour anticipé : les hooks s'appellent dans le même ordre à
  // chaque rendu.
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    const auth = isAuthenticated();
    setAuthenticated(auth);
    setReady(true);
    if (!auth && !USE_MOCK) {
      router.replace('/login');
    }
  }, [router]);

  if (!ready) return null;

  if (!authenticated && !USE_MOCK) {
    return null;
  }

  const user = getAdminUser();
  // Tant que le profil charge, `can` répond faux et la barre reste vide : une
  // entrée qui apparaît une seconde trop tard vaut mieux qu'une qui s'affiche
  // puis disparaît.
  const rubriques = rubriquesNav
    .map((r) => ({ ...r, entrees: r.entrees.filter((item) => can(item.permission)) }))
    .filter((r) => r.entrees.length > 0);

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      {/* Sidebar */}
      <aside
        className={cn(
          "flex flex-col border-r bg-white dark:bg-zinc-900 dark:border-zinc-800 transition-all duration-300",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <div className="flex items-center gap-3 px-4 h-16 border-b dark:border-zinc-800">
          <img
            src="/gestion/logo.png"
            alt="Alanya"
            width={36}
            height={36}
            className="shrink-0 rounded-lg shadow-sm object-contain"
          />
          {!collapsed && (
            <span className="text-lg font-bold tracking-tight">Alanya Work</span>
          )}
        </div>

        <nav className="flex-1 px-2 py-3 overflow-y-auto">
          {rubriques.map((rubrique, i) => (
            <div key={rubrique.titre} className={cn("space-y-1", i > 0 && "mt-3")}>
              {collapsed ? (
                i > 0 && <div className="mx-2 mb-2 border-t border-zinc-200 dark:border-zinc-800" aria-hidden="true" />
              ) : (
                <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  {rubrique.titre}
                </p>
              )}
          {rubrique.entrees.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                className={cn(
                  "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                )}
              >
                <span className="relative shrink-0">
                  <item.icon className="h-5 w-5" />
                </span>
                {!collapsed && <span className="flex-1 text-left">{item.label}</span>}
              </button>
            );
          })}
            </div>
          ))}
        </nav>

        <div className="border-t dark:border-zinc-800 p-2 space-y-1">
          {!collapsed && user && (
            <button
              onClick={() => router.push("/profile")}
              className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors truncate"
            >
              <UserCircle className="h-5 w-5 shrink-0 text-indigo-500" />
              <span className="truncate">{user.nom || user.pseudo || user.email}</span>
            </button>
          )}
          <button
            onClick={() => { adminLogout(); }}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 transition-colors"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            {!collapsed && <span>Déconnexion</span>}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between h-16 px-6 border-b bg-white dark:bg-zinc-900 dark:border-zinc-800">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
          >
            {collapsed ? <Menu className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button
              onClick={() => router.push("/profile")}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              title="Mon profil"
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.nom}
                  className="h-8 w-8 rounded-full object-cover shrink-0"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden"); }}
                />
              ) : null}
              <div className={`h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white text-xs font-bold shrink-0 ${user?.avatarUrl ? "hidden" : ""}`}>
                {user?.nom ? user.nom.split(" ").map((w: string) => w[0]).join("").toUpperCase().slice(0, 2) : "AD"}
              </div>
            </button>
          </div>
        </header>

        {/* Hors du conteneur défilant : une alerte qui remonte avec la page
            se perd dès qu'on descend dans une liste. */}
        <AdminAlerts />

        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
