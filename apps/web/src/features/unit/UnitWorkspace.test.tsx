import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { UnitWorkspace } from "./UnitWorkspace";
import { convert, groups } from "./units";

it("convertit les sept grandeurs et applique les décalages de température", () => {
  for (const [key, input, expected] of [
    ["Longueur", 1000, 1], ["Masse", 2, 2000], ["Température", -40, -40],
    ["Volume", 1, 1000], ["Surface", 10000, 1], ["Durée", 1, 60], ["Vitesse", 90, 25],
  ] as const) {
    const [from, to] = groups[key];
    expect(convert(input, from, to)).toBeCloseTo(expected);
    expect(convert(expected, to, from)).toBeCloseTo(input);
  }
  const [celsius, fahrenheit, kelvin] = groups.Température;
  expect(convert(0, celsius, kelvin)).toBe(273.15);
  expect(convert(32, fahrenheit, celsius)).toBe(0);
});

it("conserve la valeur, inverse les unités et efface les résultats invalides", () => {
  render(<UnitWorkspace />);
  const field = screen.getByLabelText("Valeur à convertir");
  fireEvent.change(field, { target: { value: "12,5" } });
  fireEvent.click(screen.getByLabelText("Température"));
  expect(screen.getByRole("status")).toHaveTextContent("54,5 °F");
  fireEvent.click(screen.getByLabelText("Inverser les unités"));
  fireEvent.change(field, { target: { value: "-40" } });
  expect(screen.getByRole("status")).toHaveTextContent("-40 °C");
  fireEvent.change(field, { target: { value: "1,2.3" } });
  expect(screen.getByRole("alert")).toBeInTheDocument();
  expect(screen.getByRole("status")).not.toHaveTextContent("-40");
});
