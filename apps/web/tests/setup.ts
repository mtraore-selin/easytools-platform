import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);

globalThis.URL.createObjectURL = () => "blob:easytools-test";
globalThis.URL.revokeObjectURL = () => undefined;
