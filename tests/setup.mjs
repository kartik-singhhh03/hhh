import { beforeEach, vi } from "vitest";

// Safety net: a test that forgets its mock fails instead of calling a real API.
beforeEach(() => {
  vi.stubGlobal("fetch", () => {
    throw new Error("Tests must not use the network");
  });
});
