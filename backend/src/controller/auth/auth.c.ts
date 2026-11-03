import type { Request, Response } from 'express';
import { loginSchema, registerSchema } from '../../schema/auth.t'
import { db } from '../../prisma/db'
import jsonwebtoken from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { clearAuthCookies, getRefreshTokenCookie, setAuthCookies } from '../../utils/auth.u';


export const register = async (req: Request, res: Response) => {
    try {

        const schema = registerSchema.safeParse(req.body);

        if (!schema.success) {
            return res.status(400).json({
                error: 'Invalid request data',
            });
        }

        const { email, password } = schema.data;

        // Check existing user
        const existingUser = await db.orm.users
            .where({ email })
            .first();

        if (existingUser) {
            return res.status(409).json({
                error: 'User with this email already exists'
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create new user
        const newUser = await db.orm.users.create({
            email,
            password: hashedPassword
        });

        // Check JWT secrets
        const accessSecret = process.env.ACCESS_TOKEN_SECRET;
        const refreshSecret = process.env.REFRESH_TOKEN_SECRET;

        if (!accessSecret || !refreshSecret) {
            throw new Error('JWT secrets are not configured');
        }

        // Generate refresh token
        const refreshToken = jsonwebtoken.sign(
            {
                id: newUser.id,
                type: 'refresh'
            },
            refreshSecret,
            { expiresIn: '7d', jwtid: crypto.randomUUID() }
        );

        // Hash refresh token
        const hashedRefreshToken = crypto
            .createHash('sha256')
            .update(refreshToken)
            .digest('hex');

        // Store refresh token in database
        await db.orm.refresh_tokens.create({
            userId: newUser.id,
            token: hashedRefreshToken,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            updatedAt: new Date()
        });

        // Generate access token
        const accessToken = jsonwebtoken.sign(
            {
                id: newUser.id,
                type: 'access'
            },
            accessSecret,
            { expiresIn: '15m' }
        );

        setAuthCookies(res, accessToken, refreshToken);

        // Remove password from response
        const { password: _, ...safeUser } = newUser;

        // Send response
        return res.status(201).json({
            message: 'User registered successfully',
            user: safeUser,
            tokens: {
                accessToken,
                refreshToken
            }
        });

    } catch (err: any) {
        console.error('Registration error:', err);

        return res.status(500).json({
            error: 'Registration failed'
        });
    }
};

export const login = async (req: Request, res: Response) => {
    try {
        const schema = loginSchema.safeParse(req.body)

        if (!schema.success) {
            return res.status(400).json({
                error: 'Invalid request data',
            });
        }

        const { email, password } = schema.data

        const user = await db.orm.users.where({ email }).first();
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                error: 'Invalid email or password'
            });
        }

        const accessSecret = process.env.ACCESS_TOKEN_SECRET;
        const refreshSecret = process.env.REFRESH_TOKEN_SECRET;

        if (!accessSecret || !refreshSecret) {
            throw new Error('JWT secrets are not configured');
        }

        const accessToken = jsonwebtoken.sign(
            {
                id: user.id,
                type: 'access'
            },
            accessSecret,
            { expiresIn: '15m' }
        );

        const refreshToken = jsonwebtoken.sign(
            {
                id: user.id,
                type: 'refresh'
            },
            refreshSecret,
            { expiresIn: '7d', jwtid: crypto.randomUUID() }
        );

        const hashedRefreshToken = crypto
            .createHash('sha256')
            .update(refreshToken)
            .digest('hex');

        await db.orm.refresh_tokens.create({
            userId: user.id,
            token: hashedRefreshToken,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            updatedAt: new Date()
        });

        setAuthCookies(res, accessToken, refreshToken);

        const { password: _, ...safeUser } = user;

        return res.status(200).json({
            message: 'Login successful',
            user: safeUser,
            accessToken
        });
    } catch (err: any) {
        console.error('Login error:', err);

        return res.status(500).json({
            error: 'Login failed'
        });
    }
};

export const logout = async (req: Request, res: Response) => {
    try {
        const refreshToken = getRefreshTokenCookie(req);

        if (refreshToken) {
            const hashedRefreshToken = crypto
                .createHash('sha256')
                .update(refreshToken)
                .digest('hex');

            await db.orm.refresh_tokens.where({ token: hashedRefreshToken }).delete();
        }

        clearAuthCookies(res);

        return res.status(200).json({
            message: 'Logout successful'
        });
    } catch (err: any) {
        console.error('Logout error:', err);

        return res.status(500).json({
            error: 'Logout failed'
        });
    }
};


export const refresh = async (req: Request, res: Response) => {
    try {
        // 1. Get refresh token from cookie
        const refreshToken = getRefreshTokenCookie(req);

        if (!refreshToken) {
            return res.status(401).json({
                error: 'Refresh token not found'
            });
        }

        // 2. Validate JWT secrets
        const refreshSecret = process.env.REFRESH_TOKEN_SECRET;
        const accessSecret = process.env.ACCESS_TOKEN_SECRET;

        if (!refreshSecret || !accessSecret) {
            throw new Error('JWT secrets are not configured');
        }

        // 3. Verify refresh JWT
        const decoded = jsonwebtoken.verify(
            refreshToken,
            refreshSecret
        ) as { id: string; type: string };

        if (decoded.type !== 'refresh') {
            return res.status(401).json({
                error: 'Invalid token type'
            });
        }

        // 4. Hash the refresh token
        const hashedRefreshToken = crypto
            .createHash('sha256')
            .update(refreshToken)
            .digest('hex');

        // 5. Find token in database
        const findtoken = await db.orm.refresh_tokens
            .where({ token: hashedRefreshToken })
            .first();

        if (!findtoken) {
            return res.status(401).json({
                error: 'Refresh token not found'
            });
        }

        // 6. Verify user ID and expiry
        if (findtoken.userId !== decoded.id) {
            return res.status(401).json({
                error: 'Invalid refresh token'
            });
        }

        if (new Date(findtoken.expiresAt).getTime() <= Date.now()) {
            return res.status(401).json({
                error: 'Refresh token expired'
            });
        }

        // 7. Generate new tokens
        const newAccessToken = jsonwebtoken.sign(
            {
                id: decoded.id,
                type: 'access'
            },
            accessSecret,
            { expiresIn: '15m' }
        );

        const newRefreshToken = jsonwebtoken.sign(
            {
                id: decoded.id,
                type: 'refresh'
            },
            refreshSecret,
            {
                expiresIn: '7d',
                jwtid: crypto.randomUUID()
            }
        );

        // 8. Hash new refresh token
        const newHashedRefreshToken = crypto
            .createHash('sha256')
            .update(newRefreshToken)
            .digest('hex');

        // 9. Revoke old refresh token
        await db.orm.refresh_tokens
            .where({ token: hashedRefreshToken })
            .delete();

        // 10. Save new refresh token
        await db.orm.refresh_tokens.create({
            userId: decoded.id,
            token: newHashedRefreshToken,
            expiresAt: new Date(
                Date.now() + 7 * 24 * 60 * 60 * 1000
            ),
            updatedAt: new Date()
        });

        // 11. Update refresh cookie
        res.cookie('refreshToken', newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/refresh',
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        return res.status(200).json({
            message: 'Token refreshed successfully',
            accessToken: newAccessToken
        });

    } catch (err: unknown) {
        console.error('Refresh token error:', err);

        if (
            err instanceof jsonwebtoken.TokenExpiredError ||
            err instanceof jsonwebtoken.JsonWebTokenError
        ) {
            return res.status(401).json({
                error: 'Invalid or expired refresh token'
            });
        }

        return res.status(500).json({
            error: 'Token refresh failed'
        });
    }
};

