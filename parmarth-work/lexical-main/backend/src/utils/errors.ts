import { ErrorCode, ErrorStatusMap } from "../constants/errors.js";

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;

  constructor(code: ErrorCode, message: string, statusCode?: number) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode ?? ErrorStatusMap[code] ?? 500;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
