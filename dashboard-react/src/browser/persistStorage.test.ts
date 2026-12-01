import { afterEach, describe, expect, it, vi } from "vitest";
import { requestPersistentStorage } from "./persistStorage";

afterEach(() => vi.unstubAllGlobals());

describe("requestPersistentStorage", () => {
  it("calls navigator.storage.persist once", async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal("navigator", { storage: { persist } });
    await requestPersistentStorage();
    expect(persist).toHaveBeenCalledTimes(1);
  });
  it("does not throw when the API is absent", async () => {
    vi.stubGlobal("navigator", {});
    await expect(requestPersistentStorage()).resolves.toBeUndefined();
  });
  it("swallows rejections", async () => {
    vi.stubGlobal("navigator", { storage: { persist: vi.fn().mockRejectedValue(new Error("x")) } });
    await expect(requestPersistentStorage()).resolves.toBeUndefined();
  });
});
