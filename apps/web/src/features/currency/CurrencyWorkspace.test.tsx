import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CurrencyWorkspace } from "./CurrencyWorkspace";
import { parseAmount, parseRates } from "./rates";

afterEach(() => vi.unstubAllGlobals());

const feed = `<gesmes:Envelope><Cube><Cube time='2026-12-31'>
  <Cube currency='USD' rate='1.25'/>
  <Cube currency='JPY' rate='150'/>
</Cube></Cube></gesmes:Envelope>`;

it("valide les taux et utilise l’euro comme base", () => {
  expect(parseRates(feed)).toEqual({ date: "2026-12-31", rates: { EUR: 1, USD: 1.25, JPY: 150 } });
  expect(parseRates(feed.replace("150", "0"))).toBeNull();
  expect(parseRates("<html>Erreur</html>")).toBeNull();
});

it("accepte les montants français et refuse les formats ambigus", () => {
  expect(parseAmount("1 234,56")).toBe(1234.56);
  expect(parseAmount("0.25")).toBe(0.25);
  expect(parseAmount("0")).toBe(0);
  for (const value of ["", "-1", "1 2", "1,2.3", "1e2", "1000000000000"]) expect(parseAmount(value)).toBeNull();
});

it("permet de réessayer puis calcule les taux croisés sans envoyer les montants", async () => {
  const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json(parseRates(feed)));
  vi.stubGlobal("fetch", request);
  render(<CurrencyWorkspace />);
  fireEvent.click(await screen.findByText("Réessayer"));
  await screen.findByText("31/12/2026");
  const amount = screen.getByLabelText("Montant");
  fireEvent.change(amount, { target: { value: "12,50" } });
  const [from, to] = screen.getAllByRole("combobox");
  fireEvent.change(from, { target: { value: "USD" } });
  fireEvent.change(to, { target: { value: "JPY" } });
  expect(screen.getByRole("status")).toHaveTextContent("1 500 JPY");
  fireEvent.click(screen.getByRole("button", { name: "Inverser les devises" }));
  expect(screen.getByRole("status")).toHaveTextContent("0,104167 USD");
  fireEvent.change(amount, { target: { value: "-5" } });
  expect(screen.getByRole("status")).toHaveTextContent("—");
  expect(request).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenLastCalledWith("/api/exchange-rates", { signal: expect.anything() });
});
