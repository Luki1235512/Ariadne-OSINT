import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.js";

const DATABASE_URL = "postgres://user:password@127.0.0.1:5432/ariadne";

describe("loadConfig", () => {
  it("uses safe defaults when only the database is set", () => {
    expect(loadConfig({ DATABASE_URL })).toEqual({
      HOST: "127.0.0.1",
      PORT: 3000,
      LOG_LEVEL: "info",
      TRUST_PROXY_HOPS: 0,
      DATABASE_URL,
      GDELT_ENABLED: false,
    });
  });

  it("reads values from the environment", () => {
    expect(
      loadConfig({
        HOST: "0.0.0.0",
        PORT: "8000",
        LOG_LEVEL: "debug",
        TRUST_PROXY_HOPS: "1",
        DATABASE_URL,
      }),
    ).toEqual({
      HOST: "0.0.0.0",
      PORT: 8000,
      LOG_LEVEL: "debug",
      TRUST_PROXY_HOPS: 1,
      DATABASE_URL,
      GDELT_ENABLED: false,
    });
  });

  it("requires the database connection string", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it("rejects an invalid port", () => {
    expect(() => loadConfig({ DATABASE_URL, PORT: "not-a-number" })).toThrow(/PORT/);
  });

  it("reads an optional database certificate and rejects anything else", () => {
    const cert = "-----BEGIN CERTIFICATE-----\nMIIBfake\n-----END CERTIFICATE-----";
    expect(loadConfig({ DATABASE_URL, DATABASE_CA_CERT: cert }).DATABASE_CA_CERT).toBe(cert);
    expect(() => loadConfig({ DATABASE_URL, DATABASE_CA_CERT: "ca.crt" })).toThrow(
      /DATABASE_CA_CERT/,
    );
  });

  it("accepts the web app folder only as an absolute path", () => {
    expect(loadConfig({ DATABASE_URL, WEB_DIST_DIR: "/app/web" }).WEB_DIST_DIR).toBe("/app/web");
    expect(loadConfig({ DATABASE_URL }).WEB_DIST_DIR).toBeUndefined();
    expect(() => loadConfig({ DATABASE_URL, WEB_DIST_DIR: "apps/web/dist" })).toThrow(
      /WEB_DIST_DIR/,
    );
  });

  it("turns the GDELT import on only when asked", () => {
    expect(loadConfig({ DATABASE_URL }).GDELT_ENABLED).toBe(false);
    expect(loadConfig({ DATABASE_URL, GDELT_ENABLED: "true" }).GDELT_ENABLED).toBe(true);
    expect(() => loadConfig({ DATABASE_URL, GDELT_ENABLED: "maybe" })).toThrow(/GDELT_ENABLED/);
  });

  it("rejects an invalid number of proxy hops", () => {
    expect(() => loadConfig({ DATABASE_URL, TRUST_PROXY_HOPS: "-1" })).toThrow(/TRUST_PROXY_HOPS/);
    expect(() => loadConfig({ DATABASE_URL, TRUST_PROXY_HOPS: "all" })).toThrow(/TRUST_PROXY_HOPS/);
  });

  it("rejects an unknown log level", () => {
    expect(() => loadConfig({ DATABASE_URL, LOG_LEVEL: "loud" })).toThrow(/LOG_LEVEL/);
  });
});
