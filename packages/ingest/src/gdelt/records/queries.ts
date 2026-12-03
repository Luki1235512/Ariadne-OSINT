import type { EVENT_CATEGORIES } from "@ariadne/shared";

type Category = (typeof EVENT_CATEGORIES)[number];

export const GDELT_THEMES: readonly (readonly [theme: string, category: Category])[] = [
  ["ARMEDCONFLICT", "armed_conflict"],
  ["TERROR", "terrorism"],
  ["MILITARY", "military"],
  ["PROTEST", "protest"],
  ["ELECTION", "politics"],
];

export const GDELT_LANGUAGES: readonly string[] = ["pol"];
