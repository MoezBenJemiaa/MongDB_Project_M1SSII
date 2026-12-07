import { describe, expect, it } from "vitest";
import { DatabaseSingleton } from "../src/patterns/DatabaseSingleton";

describe("DatabaseSingleton (pattern Singleton)", () => {
  it("getInstance() retourne toujours la même instance", () => {
    const premier = DatabaseSingleton.getInstance();
    const second = DatabaseSingleton.getInstance();
    expect(premier).toBe(second);
  });

  it("deux appels ne créent pas deux objets distincts", () => {
    const instances = new Set([
      DatabaseSingleton.getInstance(),
      DatabaseSingleton.getInstance(),
      DatabaseSingleton.getInstance()
    ]);
    expect(instances.size).toBe(1);
  });
});
