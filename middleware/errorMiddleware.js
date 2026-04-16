/**
 * Error handling middleware for the entire application
 * These middlewares catch errors from controllers and send formatted responses
 */

/**
 * Handle 404 errors (route not found)
 */
const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Main error handler
 * This catches all errors and sends appropriate response
 */
const errorHandler = (err, req, res, next) => {
  // Get status code (default to 500 if not set)
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message;
  let stack = err.stack;

  // Handle Mongoose validation errors
  if (err.name === "ValidationError") {
    statusCode = 400;
    const errors = Object.values(err.errors).map((val) => val.message);
    message = errors.join(", ");
  }

  // Handle Mongoose duplicate key error (email already exists, etc.)
  if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyPattern)[0];
    message = `${field} already exists. Please use another value.`;
  }

  // Handle Mongoose cast error (invalid ObjectId)
  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Handle JWT errors
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token. Please login again.";
  }

  // Handle JWT expiration error
  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Token expired. Please login again.";
  }

  // Send response based on environment
  const response = {
    success: false,
    message: message,
    statusCode: statusCode,
  };

  // Add stack trace only in development
  if (process.env.NODE_ENV === "development") {
    response.stack = stack;
    response.error = err.toString();
  }

  res.status(statusCode).json(response);
};

/**
 * Custom error class for API errors
 * Use this to throw consistent errors from controllers
 */
class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Async handler to avoid try-catch blocks in controllers
 * Wraps async functions and catches errors automatically
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Handle specific MongoDB errors
 */
const handleMongoError = (err) => {
  // Duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return new ApiError(400, `${field} already exists`);
  }
  return err;
};

export {
  notFound,
  errorHandler,
  ApiError,
  asyncHandler,
  handleMongoError,
};