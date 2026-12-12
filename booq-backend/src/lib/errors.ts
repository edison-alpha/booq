import { log } from "./log.ts";

/** An error with a stable machine code, mapped to application/problem+json. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const unauthorized = (msg = "Your session is not valid. Sign in again.") => new AppError(401, "auth.unauthorized", msg);
export const forbidden = (msg: string) => new AppError(403, "auth.forbidden", msg);
export const notFound = (what: string) => new AppError(404, "not_found", `${what} not found.`);
export const invalid = (msg: string) => new AppError(400, "input.invalid", msg);
export const conflict = (code: string, msg: string) => new AppError(409, code, msg);

export function problem(error: unknown): { status: number; body: Record<string, unknown> } {
  if (error instanceof AppError) {
    return {
      status: error.status,
      body: { type: `https://booq.app/errors/${error.code}`, title: error.message, status: error.status, detail: error.message, code: error.code },
    };
  }
  log("request.failed", { error: (error as Error)?.message?.split("\n")[0] }, "error");
  return {
    status: 500,
    body: { type: "https://booq.app/errors/internal", title: "Something went wrong on the server.", status: 500, detail: "Something went wrong on the server.", code: "internal" },
  };
}
