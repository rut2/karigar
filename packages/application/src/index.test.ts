import { expect, it } from "vitest";
import { packageName } from "./index.ts";

it("names the application package", () => {
  expect(packageName).toBe("@karigar/application");
});
