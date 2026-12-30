"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { troncons, type Position } from "@/lib/deplacements";

/**
 * LE FOND DE CARTE EST LIBRE, et l'adresse se change sans toucher au code :
 * `NEXT_PUBLIC_CARTE_URL` accueillera notre propre serveur de cartes. La
 * mention de la source est une obligation de sa licence.
 */
const FOND = process.env.NEXT_PUBLIC_CARTE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const SOURCE =
  process.env.NEXT_PUBLIC_CARTE_SOURCE ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** Demandé en réunion : l'objet qui se déplace est en vert. */
const VERT = "#15803d";
const GRIS = "#52525b";

export interface PersonneSurCarte {
  id: string;
  nom: string;
  positions: Position[];
  /** Faux : la dernière position date, le point devient creux et gris. */
  recente: boolean;
}

const ll = (p: Position): [number, number] => [p.lat, p.lon];

/**
 * Cadre la carte quand `cle` change, et suit la personne choisie quand elle bouge.
 * Sans personne choisie, quelqu'un qui sort du cadre le fait s'élargir : la
 * carte est projetée, personne n'est à la souris. Une carte déplacée à la main
 * reste où on l'a mise, jusqu'à « Tout voir ».
 */
function Cadre({ cle, points, suivre }: { cle: string; points: Position[]; suivre: Position | null }) {
  const map = useMap();
  const fait = useRef("");
  const aLaMain = useRef(false);
  useEffect(() => {
    map.attributionControl.setPrefix(false);
    const main = () => {
      aLaMain.current = true;
    };
    map.on("dragstart", main);
    return () => {
      map.off("dragstart", main);
    };
  }, [map]);
  const choisie = suivre !== null;
  useEffect(() => {
    if (points.length === 0) return;
    const sorti = !choisie && !aLaMain.current && points.some((p) => !map.getBounds().contains(ll(p)));
    if (fait.current === cle && !sorti) return;
    if (fait.current !== cle) aLaMain.current = false;
    fait.current = cle;
    if (points.length === 1) map.setView(ll(points[0]), 16);
    else map.fitBounds(L.latLngBounds(points.map(ll)), { padding: [48, 48], maxZoom: 17 });
  }, [cle, points, choisie, map]);
  const lat = suivre?.lat;
  const lon = suivre?.lon;
  useEffect(() => {
    if (lat !== undefined && lon !== undefined) map.panTo([lat, lon]);
  }, [lat, lon, map]);
  return null;
}

/** La carte ne sait pas seule que son cadre a changé de taille (plein écran, panneau). */
function Taille() {
  const map = useMap();
  useEffect(() => {
    const o = new ResizeObserver(() => map.invalidateSize());
    o.observe(map.getContainer());
    return () => o.disconnect();
  }, [map]);
  return null;
}

function Trace({ positions, couleur }: { positions: Position[]; couleur: string }) {
  return (
    <>
      {troncons(positions).map((t) => (
        <Polyline
          key={`${t.points[0].le}-${t.sur}`}
          positions={t.points.map(ll)}
          pathOptions={{ color: couleur, weight: t.sur ? 5 : 3, opacity: t.sur ? 0.85 : 0.7, dashArray: t.sur ? undefined : "4 10" }}
        />
      ))}
    </>
  );
}

export function CarteDirect({ personnes, suivie, cadrage }: { personnes: PersonneSurCarte[]; suivie: string | null; cadrage: number }) {
  const dernieres = personnes.flatMap((p) => p.positions.slice(-1));
  const cible = personnes.find((p) => p.id === suivie)?.positions.at(-1) ?? null;
  // Une personne qui apparaît recadre la carte ; un simple déplacement, non.
  const visibles = personnes.filter((p) => p.positions.length > 0).map((p) => p.id);
  return (
    <MapContainer center={[5, 12]} zoom={5} className="h-full w-full" style={{ background: "#e4e4e7" }}>
      <TileLayer url={FOND} attribution={SOURCE} maxZoom={19} />
      <Taille />
      <Cadre cle={`${cadrage}:${visibles.join()}`} points={dernieres} suivre={cible} />
      {personnes.map((p) => (
        <Trace key={p.id} positions={p.positions} couleur={VERT} />
      ))}
      {personnes.map((p) => {
        const d = p.positions.at(-1);
        if (!d) return null;
        return (
          <CircleMarker
            key={`${p.id}-${p.recente}`}
            center={ll(d)}
            radius={11}
            pathOptions={
              p.recente
                ? { color: "#ffffff", weight: 3, fillColor: VERT, fillOpacity: 1 }
                : { color: GRIS, weight: 4, fillColor: "#ffffff", fillOpacity: 1 }
            }
          >
            <Tooltip permanent direction="top" offset={[0, -12]}>
              {p.nom}
              {p.recente ? "" : " (position ancienne)"}
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}

/** Le trajet passé d'une personne, avec son départ et son arrivée. */
export function CarteTrajet({ positions, onPrete }: { positions: Position[]; onPrete: () => void }) {
  const premier = positions[0];
  const dernier = positions[positions.length - 1];
  return (
    <MapContainer center={[5, 12]} zoom={5} zoomSnap={0.5} className="h-full w-full" style={{ background: "#e4e4e7" }}>
      <TileLayer url={FOND} attribution={SOURCE} maxZoom={19} eventHandlers={{ load: onPrete }} />
      <Cadre cle={`${premier.le}-${dernier.le}`} points={positions} suivre={null} />
      <Trace positions={positions} couleur={VERT} />
      <CircleMarker center={ll(premier)} radius={8} pathOptions={{ color: VERT, weight: 4, fillColor: "#ffffff", fillOpacity: 1 }}>
        <Tooltip permanent direction="left" offset={[-10, 0]}>
          Départ
        </Tooltip>
      </CircleMarker>
      {positions.length > 1 && (
        <CircleMarker center={ll(dernier)} radius={9} pathOptions={{ color: "#ffffff", weight: 3, fillColor: VERT, fillOpacity: 1 }}>
          <Tooltip permanent direction="right" offset={[10, 0]}>
            Arrivée
          </Tooltip>
        </CircleMarker>
      )}
    </MapContainer>
  );
}
