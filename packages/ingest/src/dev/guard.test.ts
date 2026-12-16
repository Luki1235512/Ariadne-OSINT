import { describe, expect, it } from "vitest";
import { isLocalDatabaseUrl } from "./guard.js";

describe("isLocalDatabaseUrl", () => {
  it("accepts a database on this machine", () => {
    expect(isLocalDatabaseUrl("postgres://ariadne:pw@127.0.0.1:5432/ariadne")).toBe(true);
    expect(isLocalDatabaseUrl("postgres://ariadne:pw@localhost/ariadne")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://ariadne:pw@LOCALHOST:5432/ariadne")).toBe(true);
    expect(isLocalDatabaseUrl("postgres://ariadne:pw@[::1]:5432/ariadne")).toBe(true);
  });

  it("refuses a hosted database", () => {
    expect(
      isLocalDatabaseUrl(
        "postgresql://postgres.abc:pw@aws-0-eu-central-1.pooler.supabase.com:5432/postgres",
      ),
    ).toBe(false);
    expect(isLocalDatabaseUrl("postgres://ariadne:pw@db:5432/ariadne")).toBe(false);
    expect(isLocalDatabaseUrl("postgres://ariadne:pw@localhost.example.com/ariadne")).toBe(false);
    expect(isLocalDatabaseUrl("postgres://ariadne:pw@127.0.0.2/ariadne")).toBe(false);
  });

  it("refuses a host given as a query parameter", () => {
    expect(isLocalDatabaseUrl("postgres://ariadne:pw@localhost/ariadne?host=example.com")).toBe(
      false,
    );
    expect(isLocalDatabaseUrl("postgres://ariadne:pw@localhost/ariadne?hostaddr=203.0.113.5")).toBe(
      false,
    );
  });

  it("refuses text that is not a Postgres URL", () => {
    expect(isLocalDatabaseUrl("")).toBe(false);
    expect(isLocalDatabaseUrl("localhost")).toBe(false);
    expect(isLocalDatabaseUrl("https://localhost/ariadne")).toBe(false);
  });
});
