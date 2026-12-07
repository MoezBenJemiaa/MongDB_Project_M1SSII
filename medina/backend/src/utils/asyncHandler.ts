import { NextFunction, Request, RequestHandler, Response } from "express";

/** Enveloppe une fonction async pour transmettre les erreurs à Express. */
export const asyncHandler = (
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler => {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};
