import type { Locator } from "@playwright/test";
import { SINGLE_POINT, STACKED_POINT } from "../seed.js";
import { expect, test } from "./fixtures.js";

const CENTER: [number, number] = [19.4, 52.1];
const ZOOM = 5.5;

function mercatorY(lat: number): number {
  return Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
}

async function pointOnMap(map: Locator, [lon, lat]: [number, number]) {
  const box = await map.boundingBox();
  if (box === null) {
    throw new Error("the map has no size");
  }
  const worldSize = 512 * 2 ** ZOOM;
  return {
    x: box.width / 2 + ((lon - CENTER[0]) / 360) * worldSize,
    y: box.height / 2 + ((mercatorY(CENTER[1]) - mercatorY(lat)) / (2 * Math.PI)) * worldSize,
  };
}

test("the reports in view are listed newest first, and the time filter is kept in the address", async ({
  page,
}) => {
  await page.goto("/");
  const reports = page.getByRole("region", { name: /Reports in view/ });
  const items = reports.getByRole("listitem");

  await expect(items).toHaveCount(4);
  await expect(items.first()).toContainText("Ćwiczenia wojskowe pod Radomiem");

  await page.getByRole("radio", { name: "24 hours" }).check();
  await expect(items).toHaveCount(2);
  await expect(page).toHaveURL(/window=24h/);

  await page.getByRole("radio", { name: "30 days" }).check();
  await expect(items).toHaveCount(5);

  await page.reload();
  await expect(page.getByRole("radio", { name: "30 days" })).toBeChecked();
  await expect(items).toHaveCount(5);
});

test("choosing a report in the list opens it with its outlet, link and notice", async ({
  page,
}) => {
  await page.goto("/");
  const entry = page
    .getByRole("region", { name: /Reports in view/ })
    .getByRole("button", { name: "Wizyta ministra obrony" });

  await entry.focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/object=test%3Aevent%3Adays-ago/);
  await expect(
    page.getByRole("heading", { level: 2, name: "Wizyta ministra obrony" }),
  ).toBeFocused();
  const panel = page.getByRole("complementary", { name: "Side panel" });
  await expect(panel).toContainText("Media report, not an official source.");
  await expect(panel).toContainText("example.org");
  const link = panel.getByRole("link", { name: "Read the article at example.org" });
  await expect(link).toHaveAttribute("href", "https://example.org/news/days-ago");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
});

test("clicking a cluster lists its reports, and clicking a dot opens its report", async ({
  page,
}) => {
  await page.goto("/");
  const map = page.getByRole("application", { name: "Map" });
  await expect(
    page.getByRole("region", { name: /Reports in view/ }).getByRole("listitem"),
  ).toHaveCount(4);

  await map.click({ position: await pointOnMap(map, STACKED_POINT) });
  const here = page.getByRole("region", { name: /Reports here/ });
  await expect(here.getByRole("listitem")).toHaveCount(3);

  await here.getByRole("button", { name: "Konwój na drodze krajowej" }).click();
  await expect(
    page.getByRole("heading", { level: 2, name: "Konwój na drodze krajowej" }),
  ).toBeVisible();
  await expect(here).toBeVisible();

  await map.click({ position: await pointOnMap(map, SINGLE_POINT) });
  await expect(page).toHaveURL(/object=test%3Aevent%3Adays-ago/);
  await expect(here).toHaveCount(0);
});
