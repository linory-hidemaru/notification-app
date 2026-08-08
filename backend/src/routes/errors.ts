import { ZodError } from "zod";

export function validationError(error: ZodError) {
  return {
    error: {
      code: "VALIDATION_ERROR",
      message: error.issues[0]?.message ?? "Invalid request",
      details: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    },
  };
}

export function notFoundError(resource: string) {
  return {
    error: {
      code: "NOT_FOUND",
      message: `${resource} not found`,
    },
  };
}

export function conflictError(message: string) {
  return {
    error: {
      code: "VALIDATION_ERROR",
      message,
    },
  };
}
