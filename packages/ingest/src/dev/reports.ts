import type { z } from "zod";
import { EVENT_CATEGORIES, type EventInput } from "@ariadne/shared";

export const DEV_SOURCE_ID = "synthetic:dataset:dev";

type Category = (typeof EVENT_CATEGORIES)[number];
type Position = [lon: number, lat: number];

export interface DevReport {
  event: z.input<typeof EventInput>;
  position: Position;
}

interface Draft {
  key: string;
  headline: string;
  category: Category;
  minutesAgo: number;
  position: Position;
  place: string | null;
  publisher?: string | null;
  linked?: boolean;
}

const MINUTE = 60 * 1000;
const HOUR_MINUTES = 60;
const DAY_MINUTES = 24 * HOUR_MINUTES;

export const DENSE_CLUSTER_SIZE = 200;

const KRAKOW: Position = [19.945, 50.065];
const WARSAW: Position = [21.012, 52.23];

function stacked(): Draft[] {
  return EVENT_CATEGORIES.map((category, index) => ({
    key: `stacked-${String(index + 1)}`,
    headline: `Kilka raportów w jednym punkcie, nr ${String(index + 1)}`,
    category,
    minutesAgo: (index + 1) * HOUR_MINUTES,
    position: KRAKOW,
    place: "Kraków, Małopolskie, Poland",
  }));
}

function longHeadlines(): Draft[] {
  const words =
    "Bardzo długi nagłówek artykułu o ćwiczeniach wojskowych, zmianach w ruchu drogowym, " +
    "zamkniętych przejściach granicznych i komunikatach służb, który nie mieści się w jednej " +
    "linii panelu i musi się zawinąć bez rozpychania układu strony ani nachodzenia na sąsiednie " +
    "elementy listy raportów";
  return [
    {
      key: "long-words",
      headline: words,
      category: "military",
      minutesAgo: 3 * HOUR_MINUTES,
      position: [18.646, 54.352],
      place: "Gdańsk, Pomorskie, Poland",
    },
    {
      key: "long-token",
      headline: `Komunikat: ${"Konstantynopolitańczykowianeczka".repeat(6)}`,
      category: "politics",
      minutesAgo: 4 * HOUR_MINUTES,
      position: [16.925, 52.406],
      place: "Poznań, Wielkopolskie, Poland",
    },
  ];
}

function everyCategory(): Draft[] {
  const places: Readonly<Record<Category, [Position, string]>> = {
    armed_conflict: [[22.568, 51.25], "Lublin, Lubelskie, Poland"],
    military: [[17.038, 51.108], "Wrocław, Dolnośląskie, Poland"],
    terrorism: [[14.553, 53.428], "Szczecin, Zachodniopomorskie, Poland"],
    protest: [[23.164, 53.132], "Białystok, Podlaskie, Poland"],
    politics: [[22.004, 50.041], "Rzeszów, Podkarpackie, Poland"],
  };
  return EVENT_CATEGORIES.map((category, index) => {
    const [position, place] = places[category];
    return {
      key: `category-${category}`,
      headline: `Raport w kategorii ${category}`,
      category,
      minutesAgo: (5 + index) * HOUR_MINUTES,
      position,
      place,
    };
  });
}

function windowEdges(): Draft[] {
  const edge = (key: string, minutesAgo: number, position: Position, place: string): Draft => ({
    key,
    headline: `Granica okna czasowego: ${key}`,
    category: "protest",
    minutesAgo,
    position,
    place,
  });
  return [
    edge("edge-24h-inside", DAY_MINUTES - 10, [19.456, 51.759], "Łódź, Łódzkie, Poland"),
    edge("edge-24h-outside", DAY_MINUTES + 10, [19.47, 51.77], "Łódź, Łódzkie, Poland"),
    edge(
      "edge-7d-inside",
      7 * DAY_MINUTES - 10,
      [18.598, 53.013],
      "Toruń, Kujawsko-Pomorskie, Poland",
    ),
    edge(
      "edge-7d-outside",
      7 * DAY_MINUTES + 10,
      [18.61, 53.02],
      "Toruń, Kujawsko-Pomorskie, Poland",
    ),
  ];
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function denseCluster(): Draft[] {
  const random = mulberry32(1235512);
  return Array.from({ length: DENSE_CLUSTER_SIZE }, (_, index) => {
    const lon = WARSAW[0] + (random() - 0.5) * 0.5;
    const lat = WARSAW[1] + (random() - 0.5) * 0.3;
    const category = EVENT_CATEGORIES[index % EVENT_CATEGORIES.length] ?? "military";
    return {
      key: `dense-${String(index + 1).padStart(3, "0")}`,
      headline: `Raport z gęstego skupiska nr ${String(index + 1)}`,
      category,
      minutesAgo: Math.floor(random() * 29 * DAY_MINUTES),
      position: [round(lon), round(lat)],
      place: "Warszawa, Mazowieckie, Poland",
    };
  });
}

function outsidePoland(): Draft[] {
  const places: [string, Position, string, Category][] = [
    ["berlin", [13.405, 52.52], "Berlin, Berlin, Germany", "politics"],
    ["vilnius", [25.28, 54.687], "Vilnius, Vilniaus Apskritis, Lithuania", "military"],
    ["lviv", [24.03, 49.842], "Lviv, L'vivs'ka Oblast', Ukraine", "armed_conflict"],
    ["prague", [14.42, 50.088], "Prague, Hlavni Mesto Praha, Czech Republic", "protest"],
    ["kaliningrad", [20.511, 54.71], "Kaliningrad, Kaliningrad, Russia", "military"],
  ];
  return places.map(([key, position, place, category], index) => ({
    key: `abroad-${key}`,
    headline: `Raport spoza Polski: ${place}`,
    category,
    minutesAgo: (10 + index) * HOUR_MINUTES,
    position,
    place,
  }));
}

function missingFields(): Draft[] {
  return [
    {
      key: "no-outlet-link-place",
      headline: "Raport bez wydawcy, linku i nazwy miejsca",
      category: "terrorism",
      minutesAgo: 2 * HOUR_MINUTES,
      position: [20.628, 50.866],
      place: null,
      publisher: null,
      linked: false,
    },
  ];
}

function round(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}

export function devReports(now: Date): DevReport[] {
  const drafts = [
    ...stacked(),
    ...longHeadlines(),
    ...everyCategory(),
    ...windowEdges(),
    ...denseCluster(),
    ...outsidePoland(),
    ...missingFields(),
  ];
  return drafts.map((draft) => {
    const id = `synthetic:event:${draft.key}`;
    return {
      event: {
        id,
        type: "Event",
        countryCode: null,
        displayName: draft.headline,
        startsAt: new Date(now.getTime() - draft.minutesAgo * MINUTE).toISOString(),
        endsAt: null,
        properties: {
          kind: "media_report",
          category: draft.category,
          official: false,
          url: draft.linked === false ? null : `https://example.org/synthetic/${draft.key}`,
          publisher: draft.publisher === undefined ? "example.org" : draft.publisher,
          placeName: draft.place,
          locationPrecision: draft.place === null ? null : "city",
        },
      },
      position: draft.position,
    };
  });
}
