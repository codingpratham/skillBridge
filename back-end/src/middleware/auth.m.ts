import type { NextFunction, Request, Response } from "express";
import jsonwebtoken from "jsonwebtoken";

declare module "express" {
    interface Request {
        userId?: string;
    }
}

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
    try {
        const authHeader = req.headers.authorization;
        const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;
        const token = bearerToken || req.cookies?.accessToken;

        if (!token) {
            return res.status(401).json({
                error: "Authentication token required"
            });
        }

        const accessSecret = process.env.ACCESS_TOKEN_SECRET;
        if (!accessSecret) {
            throw new Error("ACCESS_TOKEN_SECRET is not configured");
        }

        const tokenVerification = jsonwebtoken.verify(
            token,
            accessSecret
        ) as { id: string; type: string };

        if (tokenVerification.type !== "access") {
            return res.status(401).json({
                error: "Invalid token type"
            });
        }

        req.userId = tokenVerification.id;
        return next();
    } catch (error: unknown) {
        if (
            error instanceof jsonwebtoken.TokenExpiredError ||
            error instanceof jsonwebtoken.JsonWebTokenError
        ) {
            return res.status(401).json({
                error: "Invalid or expired token"
            });
        }

        console.error("Error in authMiddleware:", error);
        return res.status(500).json({
            error: "Authentication middleware error"
        });
    }
};
