import { tools } from "@easytools/tool-manifest";
import { expect, test } from "@playwright/test";

const imageToolCount = tools.filter((tool) => tool.category === "image").length;

test("garde le dépôt visible et permet de choisir un outil au clavier", async ({ page }, testInfo) => {
  const width = testInfo.project.name === "mobile" ? 390 : 1440;
  const height = testInfo.project.name === "mobile" ? 844 : 900;
  await page.setViewportSize({ width, height });
  await page.goto("/fr/outils/fusionner-pdf");
  await expect(page.locator("[data-ready='true']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fusionner des PDF", level: 1 })).toBeVisible();
  const upload = page.getByText("Choisir des fichiers PDF", { exact: true });
  await expect(upload).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.screenshot({ path: testInfo.outputPath("merge.png"), animations: "disabled" });

  const tools = page.getByRole("button", { name: "Outils PDF" });
  await tools.press("Enter");
  await expect(tools).toHaveAttribute("aria-expanded", "true");
  const directory = page.locator("#tool-directory");
  await expect(directory.getByRole("link")).toHaveCount(17);
  await expect(directory.getByRole("link", { name: "Convertir un HEIC en JPG" })).toHaveCount(0);
  await expect(directory.getByRole("link", { name: "Extraire les images d’un PDF" })).toBeVisible();
  await expect(directory.getByRole("link", { name: "Extraire le texte" })).toBeVisible();
  await expect(directory.getByRole("link", { name: "Comparer deux PDF" })).toBeVisible();
  await expect(directory.getByRole("link", { name: "Caviarder un PDF" })).toBeVisible();
  await expect(directory.getByRole("link", { name: "Protéger par mot de passe" })).toBeVisible();
  await expect(directory.getByRole("link", { name: "Reconnaître le texte d’un scan" })).toBeVisible();
  await expect(directory.getByRole("link", { name: "Ajouter un filigrane" })).toBeVisible();
  await expect(directory.getByRole("link", { name: "Numéroter les pages" })).toBeVisible();
  const active = directory.getByRole("link", { name: "Fusionner des PDF" });
  await expect(active).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Tab");
  await expect(active).toBeFocused();
  const bounds = await directory.boundingBox();
  expect(bounds?.x).toBeGreaterThanOrEqual(0);
  expect((bounds?.x ?? width) + (bounds?.width ?? width)).toBeLessThanOrEqual(width);
  await page.screenshot({ path: testInfo.outputPath("tools.png"), animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(tools).toBeFocused();
  await expect(directory).toBeHidden();

  await tools.click();
  await page.locator(".site-header").click({ position: { x: 4, y: 4 } });
  await expect(directory).toBeHidden();
  await tools.click();
  await directory.getByRole("link", { name: "Extraire des pages" }).click();
  await expect(page).toHaveURL(/\/fr\/outils\/extraire-pages-pdf$/);
  await expect(directory).toBeHidden();
});

test("ouvre le catalogue du module depuis l’en-tête et retrouve ses outils", async ({ page }, testInfo) => {
  if (testInfo.project.name === "mobile") await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/fr/outils/fusionner-pdf");
  const modules = page.getByRole("navigation", { name: "Modules EasyTools" });
  const pdf = modules.getByRole("link", { name: "EasyPDF" });
  const image = modules.getByRole("link", { name: "EasyImage" });
  await expect(pdf).toHaveAttribute("aria-current", "true");
  await expect(image).toBeInViewport({ ratio: 1 });
  await image.press("Enter");
  await expect(page).toHaveURL(/\/fr\/images$/);
  await expect(image).toHaveAttribute("aria-current", "page");
  await expect(pdf).not.toHaveAttribute("aria-current");
  const catalog = page.getByRole("main");
  await expect(catalog.getByRole("link")).toHaveCount(imageToolCount);
  const adjust = catalog.getByRole("region", { name: "Ajuster une image" });
  const convert = catalog.getByRole("region", { name: "Convertir une image" });
  const adjustBox = (await adjust.boundingBox())!;
  const convertBox = (await convert.boundingBox())!;
  expect(convertBox.y).toBeGreaterThanOrEqual(adjustBox.y + adjustBox.height);
  const firstTile = (await adjust.getByRole("link").nth(0).boundingBox())!;
  const secondTile = (await adjust.getByRole("link").nth(1).boundingBox())!;
  expect(secondTile.x).toBeGreaterThanOrEqual(firstTile.x + firstTile.width);
  expect(secondTile.y).toBe(firstTile.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(catalog.getByRole("link", { name: "Recadrer une image" }))
    .toHaveAttribute("href", "/fr/outils/recadrer-image");
  await expect(catalog.getByRole("link", { name: "Supprimer l’arrière-plan d’une image" }))
    .toHaveAttribute("href", "/fr/outils/supprimer-arriere-plan");
  await catalog.getByRole("link", { name: "Convertir un HEIC en JPG" }).click();
  await expect(page).toHaveURL(/\/fr\/outils\/heic-en-jpg$/);
  await expect(image).toHaveAttribute("aria-current", "true");
  const imageTools = page.getByRole("button", { name: "Outils image" });
  await expect(imageTools).toBeInViewport({ ratio: 1 });
  await imageTools.click();
  const directory = page.locator("#tool-directory");
  await expect(directory.getByRole("link")).toHaveCount(imageToolCount);
  await expect(directory.getByRole("link", { name: "Recadrer une image" })).toBeVisible();
  await expect(directory.getByRole("link", { name: "Convertir un HEIC en JPG" })).toHaveAttribute("aria-current", "page");
  await expect(directory.getByRole("link", { name: "Fusionner des PDF" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await pdf.click();
  await expect(page).toHaveURL(/\/fr\/pdf$/);
  await expect(pdf).toHaveAttribute("aria-current", "page");
  await expect(catalog.getByRole("link")).toHaveCount(17);
  await expect(directory).toBeHidden();
});

test("choisit PDF ou image depuis l’accueil et y revient par le logo", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Que voulez-vous faire ?" })).toBeVisible();
  const pdf = page.getByRole("region", { name: "Outils PDF" });
  const image = page.getByRole("region", { name: "Outils image" });
  await expect(pdf.getByRole("link", { name: "Convertir un HEIC en JPG" })).toHaveCount(0);
  await expect(image.getByRole("link", { name: "Fusionner des PDF" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("home.png"), fullPage: true, animations: "disabled" });

  await image.getByRole("link", { name: "Voir les outils image" }).click();
  await expect(page).toHaveURL(/\/fr\/images$/);
  await page.getByRole("link", { name: "Accueil EasyTools" }).click();
  await expect(page).toHaveURL(/\/$/);
  await pdf.getByRole("link", { name: "Voir les outils PDF" }).click();
  await expect(page).toHaveURL(/\/fr\/pdf$/);
});

test("trouve un outil par action ou format et retrouve le catalogue en effaçant la recherche", async ({ page }, testInfo) => {
  const desktop = testInfo.project.name === "chromium";
  await page.setViewportSize(desktop ? { width: 1440, height: 900 } : { width: 390, height: 844 });
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Rechercher un outil" });
  const searchStatus = page.getByRole("main").getByRole("status");
  await search.fill("detourer");
  await expect(searchStatus).toHaveText("1 outil trouvé");
  await expect(page.getByRole("link", { name: /Supprimer l’arrière-plan/ })).toBeVisible();
  await search.fill("outil introuvable");
  await expect(searchStatus).toHaveText(/Aucun outil trouvé/);
  await page.getByRole("button", { name: "Effacer la recherche" }).click();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  if (!desktop) {
    await expect(page.getByRole("link", { name: "Voir les outils PDF" })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Voir les outils image" })).toBeInViewport();
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({ path: testInfo.outputPath("design-home.png"), animations: "disabled" });

  await page.getByRole("link", { name: "Voir les outils image" }).click();
  await expect(page.getByRole("heading", { name: "Outils image", level: 1 })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("design-image-catalog.png"), animations: "disabled" });
  await search.fill("webp jpg");
  await expect(searchStatus).toHaveText("1 outil trouvé");
  await page.getByRole("link", { name: /Convertir un JPG ou PNG en WebP/ }).press("Enter");
  await expect(page).toHaveURL(/\/fr\/outils\/image-en-webp$/);
  await expect(page.getByText("Choisir un fichier JPG ou PNG")).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath("design-upload.png"), animations: "disabled" });
});

test("ouvre et quitte le catalogue PDF sans avertissement de défilement", async ({ page }, testInfo) => {
  const desktop = testInfo.project.name === "chromium";
  await page.setViewportSize(desktop ? { width: 1440, height: 900 } : { width: 375, height: 667 });
  const warnings: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "warning" && message.text().includes("Detected `scroll-behavior: smooth`")) {
      warnings.push(message.text());
    }
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-scroll-behavior", "smooth");
  await page.getByRole("link", { name: "Voir les outils PDF" }).click();
  await expect(page.getByRole("heading", { name: "Outils PDF", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Fusionner des PDF" })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath("pdf-catalog.png"), animations: "disabled" });
  await page.getByRole("link", { name: "Fusionner des PDF" }).click();
  await expect(page.getByRole("heading", { name: "Fusionner des PDF", level: 1 })).toBeVisible();
  expect(warnings).toEqual([]);
});
