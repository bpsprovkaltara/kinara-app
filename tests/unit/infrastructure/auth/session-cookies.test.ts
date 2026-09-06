/**
 * Modul: Test unit session-cookies
 * Tanggung jawab: Memastikan nama cookie yang dicari getSafeSession mengikuti
 * protokol AUTH_URL (selaras Auth.js v5 — defaultCookies(useSecureCookies ?? url
 * .protocol === "https:")), BUKAN NODE_ENV. Bug: build production di http
 * (smoke lokal / staging http) membuat getToken mencari
 * `__Secure-authjs.session-token` yang tidak pernah di-set → semua Server
 * Component redirect ke /login.
 */

import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  getAuthSecret,
  isSecureAuthCookie,
} from "@/infrastructure/auth/session-cookies";

describe("isSecureAuthCookie", () => {
  const envAsli = { ...process.env };

  beforeEach(() => {
    delete process.env.AUTH_URL;
    delete process.env.NEXTAUTH_URL;
    process.env.NODE_ENV = "production";
  });

  afterEach(() => {
    process.env = { ...envAsli };
  });

  test("NODE_ENV production di http TIDAK memakai prefix __Secure (paritas Auth.js)", () => {
    process.env.AUTH_URL = "http://localhost:3000";
    expect(isSecureAuthCookie()).toBe(false);
  });

  test("AUTH_URL https memakai prefix __Secure apa pun NODE_ENV", () => {
    process.env.AUTH_URL = "https://kinara.bps.go.id";
    expect(isSecureAuthCookie()).toBe(true);
  });

  test("fallback NEXTAUTH_URL https saat AUTH_URL kosong", () => {
    process.env.NEXTAUTH_URL = "https://kinara.example";
    expect(isSecureAuthCookie()).toBe(true);
  });

  test("tanpa URL sama sekali → false (cookie tanpa prefix)", () => {
    expect(isSecureAuthCookie()).toBe(false);
  });
});

describe("getAuthSecret", () => {
  const envAsli = { ...process.env };

  afterEach(() => {
    process.env = { ...envAsli };
  });

  test("AUTH_SECRET menang atas NEXTAUTH_SECRET", () => {
    process.env.AUTH_SECRET = "a".repeat(32);
    process.env.NEXTAUTH_SECRET = "b".repeat(32);
    expect(getAuthSecret()).toBe("a".repeat(32));
    delete process.env.AUTH_SECRET;
  });
});
