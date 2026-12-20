import { ApiError } from "../utils/ApiError.js";

const csrfProtection = (req, res, next) => {

    const safeMethods = ["GET", "HEAD", "OPTIONS"];

    if (safeMethods.includes(req.method)) {
        return next();
    }

    const origin = req.get("Origin");

    if (origin !== process.env.CORS_ORIGIN) {
        return next(new ApiError(403, "Invalid request origin"));
    }

    const csrfHeader = req.get("X-CSRF-Protection");

    if (csrfHeader !== "1") {
        return next(new ApiError(403, "CSRF protection header missing"));
    }

    next();
};

export { csrfProtection };