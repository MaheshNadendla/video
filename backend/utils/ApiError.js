// ==========================================
// CUSTOM API ERROR CLASS
// Provides structured error responses with HTTP status codes
// ==========================================
class ApiError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true; // Distinguishes from programming errors

    Error.captureStackTrace(this, this.constructor);
  }
}

export default ApiError;
