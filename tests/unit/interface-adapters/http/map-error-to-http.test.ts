import { describe, expect, it } from "vitest";
import { mapErrorToHttp } from "@/interface-adapters/http/map-error-to-http";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { NotFoundError } from "@/application/errors/NotFoundError";
import { ConflictError } from "@/application/errors/ConflictError";
import { AppError } from "@/application/errors/AppError";

describe("mapErrorToHttp", () => {
  it("maps AppError AUTHENTICATION_ERROR to 401", async () => {
    const response = mapErrorToHttp(new AppError("AUTHENTICATION_ERROR", "Token Bearer tidak valid"));
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      error: "Token Bearer tidak valid",
      code: "AUTHENTICATION_ERROR",
    });
  });
  it("maps ValidationError to 400", async () => {
    const response = mapErrorToHttp(new ValidationError("Invalid payload"));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "Invalid payload",
      code: "VALIDATION_ERROR",
    });
  });

  it("maps AuthorizationError to 403", async () => {
    const response = mapErrorToHttp(new AuthorizationError("Forbidden"));
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      error: "Forbidden",
      code: "AUTHORIZATION_ERROR",
    });
  });

  it("maps NotFoundError to 404", async () => {
    const response = mapErrorToHttp(new NotFoundError("Not found"));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      error: "Not found",
      code: "NOT_FOUND",
    });
  });

  it("maps ConflictError to 409", async () => {
    const response = mapErrorToHttp(new ConflictError("Conflict"));
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "Conflict",
      code: "CONFLICT",
    });
  });

  it("maps unknown error to 500", async () => {
    const response = mapErrorToHttp(new Error("Unknown"));
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      error: "Internal server error",
      code: "INTERNAL_SERVER_ERROR",
    });
  });
});
