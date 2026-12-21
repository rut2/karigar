import { expect, it } from "vitest";
import { packageName } from "./index.ts";

it("names the core package", () => {
  expect(packageName).toBe("@karigar/core");
});
