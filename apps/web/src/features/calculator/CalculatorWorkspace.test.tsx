import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { calculate } from "./calculate";
import { CalculatorWorkspace } from "./CalculatorWorkspace";

it.each([
  ["2+3×4", 14], ["(2+3)÷4", 1.25], ["2^3^2", 512], ["-2^2", -4], ["2^-2", .25],
  ["5!+√(9)", 123], ["log(100)+ln(e)", 3], ["2π", 2 * Math.PI], ["2(3,5+1)", 9],
  ["sin(30)", .5], ["acos(0)", 90], ["atan(1)", 45], ["1e-3", .001],
] as const)("calcule %s", (source, expected) => {
  expect(calculate(source, "DEG")).toBeCloseTo(expected);
});

it("gère les radians et les erreurs de saisie", () => {
  expect(calculate("sin(pi/2)", "RAD")).toBeCloseTo(1);
  for (const text of ["", "3+", "(2", "2 3", "1/0", "sqrt(-1)", "ln(0)", "tan(90)", "171!", "alert(1)"]) {
    expect(() => calculate(text, "DEG")).toThrow();
  }
});

it("enchaîne les calculs avec Ans et bascule en radians", () => {
  render(<CalculatorWorkspace />);
  const field = screen.getByLabelText("Expression");
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  fireEvent.change(field, { target: { value: "sin(30)" } });
  fireEvent.keyDown(field, { key: "Enter" });
  expect(screen.getByRole("status")).toHaveTextContent("0,5");
  click("×");
  click("4");
  click("=");
  expect(screen.getByRole("status")).toHaveTextContent("2");
  click("RAD");
  fireEvent.change(field, { target: { value: "cos(π)" } });
  click("=");
  expect(screen.getByRole("status")).toHaveTextContent("-1");
});
