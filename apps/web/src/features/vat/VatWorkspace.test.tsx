import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { calculateVat, hundredths } from "./vat";
import { VatWorkspace } from "./VatWorkspace";

it("arrondit au centime et conserve le total", () => {
  expect(hundredths("1 234,56")).toBe(123456n);
  expect(hundredths("12.345")).toBeNull();
  expect(calculateVat(5n, 1000n, false)).toEqual({ net: 5n, tax: 1n, gross: 6n });
  expect(calculateVat(1999n, 2000n, true)).toEqual({ net: 1666n, tax: 333n, gross: 1999n });
  expect(calculateVat(10000n, 0n, true).tax).toBe(0n);
});

it("passe de HT à TTC et valide le taux personnalisé", () => {
  render(<VatWorkspace />);
  expect(screen.getByText("120,00 €")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("5,5 %"));
  expect(screen.getByText("105,50 €")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("TTC"));
  fireEvent.change(screen.getByLabelText("Montant TTC (€)"), { target: { value: "105,50" } });
  expect(screen.getByText("100,00 €")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Autre"));
  const field = screen.getByLabelText("Taux personnalisé (%)");
  fireEvent.change(field, { target: { value: "101" } });
  expect(screen.getByRole("alert")).toBeInTheDocument();
  fireEvent.change(field, { target: { value: "8,5" } });
  expect(screen.getByText("97,24 €")).toBeInTheDocument();
});
