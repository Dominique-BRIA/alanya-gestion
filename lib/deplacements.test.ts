import { describe, expect, it } from "vitest";
import { ajouter, anciennete, distanceM, longueurM, texteDistance, troncons, type Position } from "./deplacements";

const T0 = Date.parse("2026-12-30T10:00:00Z");
const p = (lat: number, min: number): Position => ({ lat, lon: 11.5, le: new Date(T0 + min * 60_000).toISOString() });

describe("la carte en direct", () => {
  it("mesure une distance connue", () => {
    // Un degré de latitude : environ 111,2 km.
    expect(distanceM(p(3, 0), p(4, 0)) / 1000).toBeCloseTo(111.2, 0);
    expect(longueurM([])).toBe(0);
    expect(longueurM([p(3, 0)])).toBe(0);
    expect(longueurM([p(3, 0), p(3.001, 1), p(3, 2)])).toBeCloseTo(222, 0);
  });

  it("ne relie pas d'un trait plein deux relevés trop éloignés dans le temps", () => {
    const t = troncons([p(3, 0), p(3.1, 5), p(3.5, 60), p(3.6, 65)]);
    expect(t.map((x) => [x.sur, x.points.length])).toEqual([[true, 2], [false, 2], [true, 2]]);
    expect(troncons([p(3, 0)])).toEqual([]);
    expect(troncons([])).toEqual([]);
  });

  it("range un relevé en retard à sa place, une seule fois", () => {
    const a = ajouter([p(3, 0), p(3.2, 10)], [p(3.1, 5), p(3.2, 10)]);
    expect(a.map((x) => x.lat)).toEqual([3, 3.1, 3.2]);
    expect(ajouter(a, [])).toBe(a);
    expect(ajouter(a, [p(4, 20)], 2).map((x) => x.lat)).toEqual([3.2, 4]);
  });

  it("dit l'âge de la position en clair", () => {
    const le = p(3, 0).le;
    expect(anciennete(le, T0 + 5_000)).toEqual({ recente: true, texte: "à l'instant" });
    expect(anciennete(le, T0 + 45_000).texte).toBe("il y a moins d'une minute");
    expect(anciennete(le, T0 + 7 * 60_000)).toEqual({ recente: false, texte: "il y a 7 min" });
    expect(anciennete(le, T0 + 3 * 3_600_000).texte).toBe("il y a 3 h");
    // L'horloge du téléphone avance : jamais « il y a -2 min ».
    expect(anciennete(le, T0 - 120_000).texte).toBe("à l'instant");
  });

  it("écrit les distances simplement", () => {
    expect(texteDistance(0)).toBe("0 m");
    expect(texteDistance(456)).toBe("460 m");
    expect(texteDistance(12_340)).toBe("12,3 km");
  });
});
