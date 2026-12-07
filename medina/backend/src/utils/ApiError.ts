/** Erreur métier portant un code HTTP explicite. */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace?.(this, ApiError);
  }

  static badRequest(message = "Requête invalide", details?: unknown) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message = "Non autorisé") {
    return new ApiError(401, message);
  }

  static forbidden(message = "Accès refusé", details?: unknown) {
    return new ApiError(403, message, details);
  }

  static notFound(message = "Ressource introuvable") {
    return new ApiError(404, message);
  }

  static conflict(message = "Conflit avec l'état actuel", details?: unknown) {
    return new ApiError(409, message, details);
  }

  static internal(message = "Erreur interne du serveur") {
    return new ApiError(500, message);
  }
}
