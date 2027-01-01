import { expect, it } from "vitest";
import { writeCsv } from "./write-csv";

it("préserve les champs multilignes et neutralise les valeurs semblables à des formules", async () => {
  const file = writeCsv({ name: "Inventaire", widths: [], rows: [
    ["00127", "Note; « test »", 'A "B"\nC', "=2+2", "-12,5", " @valeur"].map((text) => ({ text })),
  ] }, ";");
  const bytes = new Uint8Array(await file.arrayBuffer());
  expect([...bytes.subarray(0, 3)]).toEqual([239, 187, 191]);
  expect(await file.text()).toBe('00127;"Note; « test »";"A ""B""\nC";\'=2+2;-12,5;\' @valeur\r\n');
});
