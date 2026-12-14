import type { NextFunction, Request, Response } from 'express';
import { loginSchema, registerSchema, targetRoleSchema } from '../../schema/auth.t.js'
import { db } from '../../prisma/db.js'
import jsonwebtoken from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { clearAuthCookies, getCookieValue, getRefreshTokenCookie, setAuthCookies } from '../../utils/auth.u.js';
import { getAdminRegistrationEmails } from '../../utils/admin-registration.u.js';
import { isGoogleOAuthConfigured } from '../../config/passport.js';
import passport from 'passport';

const googleOAuthStateCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/auth/google/callback'
};


export const register = async (req: Request, res: Response) => {
    try {

        const schema = registerSchema.safeParse(req.body);

        if (!schema.success) {
            return res.status(400).json({
                error: 'Invalid request data',
            });
        }

        const { fullName, email, password, accountType, institutionName, institutionCode } = schema.data;

        let institutionId: string | undefined;
        let shouldCreateInstitution = false;
        if (accountType === 'ADMIN') {
            const allowedAdminEmails = getAdminRegistrationEmails();
            if (!allowedAdminEmails.size) {
                return res.status(503).json({ error: 'Administrator registration is not enabled' });
            }
            if (!allowedAdminEmails.has(email)) {
                return res.status(403).json({ error: 'This email is not approved for administrator registration' });
            }
            const institution = await db.orm.public.Institution.where({ code: institutionCode! }).first();
            institutionId = institution?.id ?? crypto.randomUUID();
            shouldCreateInstitution = !institution;
        }

        // Check existing user
        const existingUser = await db.orm.public.User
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
        const userId = crypto.randomUUID();
        const newUser = accountType === 'ADMIN'
            ? await db.transaction(async (tx) => {
                if (shouldCreateInstitution) {
                    await tx.orm.public.Institution.create({
                        id: institutionId!,
                        code: institutionCode!,
                        name: institutionName!,
                    });
                }
                const createdUser = await tx.orm.public.User.create({
                    id: userId,
                    fullName,
                    email,
                    password: hashedPassword
                });
                await tx.orm.public.InstitutionMembership.create({
                    id: crypto.randomUUID(),
                    userId,
                    institutionId: institutionId!,
                    role: 'ADMIN',
                    department: null
                });
                return createdUser;
            })
            : await db.orm.public.User.create({
                id: userId,
                fullName,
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
        await db.orm.public.RefreshToken.create({
            id: crypto.randomUUID(),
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
            accountType,
            token: accessToken,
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

        const user = await db.orm.public.User.where({ email }).first();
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

        await db.orm.public.RefreshToken.create({
            id: crypto.randomUUID(),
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
            token: accessToken,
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
    clearAuthCookies(res);
    try {
        const refreshToken = getRefreshTokenCookie(req);

        if (refreshToken) {
            const hashedRefreshToken = crypto
                .createHash('sha256')
                .update(refreshToken)
                .digest('hex');

            await db.orm.public.RefreshToken.where({ token: hashedRefreshToken }).delete();
        }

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
        const findtoken = await db.orm.public.RefreshToken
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
        await db.orm.public.RefreshToken
            .where({ token: hashedRefreshToken })
            .delete();

        // 10. Save new refresh token
        await db.orm.public.RefreshToken.create({
            id: crypto.randomUUID(),
            userId: decoded.id,
            token: newHashedRefreshToken,
            expiresAt: new Date(
                Date.now() + 7 * 24 * 60 * 60 * 1000
            ),
            updatedAt: new Date()
        });

        // 11. Update refresh cookie
        setAuthCookies(res, newAccessToken, newRefreshToken);

        return res.status(200).json({
            message: 'Token refreshed successfully',
            token: newAccessToken,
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

export const getUser = async (req: Request, res: Response) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({
                error: 'User is not authenticated'
            });
        }

        const user = await db.orm.public.User.where({ id: userId }).first();

        if (!user) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        const { password: _, ...safeUser } = user;
        const memberships = await db.orm.public.InstitutionMembership.where({ userId }).all();
        const institutions = await db.orm.public.Institution.all();
        const institutionById = new Map(institutions.map((institution) => [institution.id, institution]));

        return res.status(200).json({
            user: {
                ...safeUser,
                memberships: memberships.map((membership) => ({
                    role: membership.role,
                    institutionId: membership.institutionId,
                    institutionName: institutionById.get(membership.institutionId)?.name ?? null
                }))
            }
        });
    }
    catch (err: any) {
        console.error('Get user error:', err);
        return res.status(500).json({
            error: 'Failed to retrieve user'
        });
    }
}

export const getAvailableTargetRoles = async (_req: Request, res: Response) => {
    const benchmarks = await db.orm.public.RoleSkill.all();
    const roles = [...new Set(benchmarks.map(({ role }) => role.trim()).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right));
    return res.status(200).json({ roles });
};

export const oauthLogin = (req: Request, res: Response, next: NextFunction): void => {
    if (!isGoogleOAuthConfigured()) {
        res.status(503).json({ error: 'Google OAuth is not configured' });
        return;
    }

    const state = crypto.randomBytes(32).toString('hex');
    res.cookie('googleOAuthState', state, {
        ...googleOAuthStateCookieOptions,
        maxAge: 10 * 60 * 1000
    });

    passport.authenticate('google', {
        scope: ['profile', 'email'],
        state
    })(req, res, next);
};

const finishGoogleLogin = async (user: Express.User, res: Response) => {
    try {
        const accessSecret = process.env.ACCESS_TOKEN_SECRET;
        const refreshSecret = process.env.REFRESH_TOKEN_SECRET;
        if (!accessSecret || !refreshSecret) {
            throw new Error('JWT secrets are not configured');
        }

        const accessToken = jsonwebtoken.sign(
            { id: user.id, type: 'access' },
            accessSecret,
            { expiresIn: '15m' }
        );
        const refreshToken = jsonwebtoken.sign(
            { id: user.id, type: 'refresh' },
            refreshSecret,
            { expiresIn: '7d', jwtid: crypto.randomUUID() }
        );
        const hashedRefreshToken = crypto.createHash('sha256').update(refreshToken).digest('hex');

        await db.orm.public.RefreshToken.create({
            id: crypto.randomUUID(),
            userId: user.id,
            token: hashedRefreshToken,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            updatedAt: new Date()
        });

        setAuthCookies(res, accessToken, refreshToken);
        const { password: _, ...safeUser } = user;

        res.status(200).json({
            message: 'Google login successful',
            user: safeUser,
            token: accessToken,
            accessToken
        });
    } catch (error: unknown) {
        console.error('Google login token creation error:', error);
        res.status(500).json({ error: 'Google login failed' });
    }
};

export const googleOAuthCallback = (req: Request, res: Response, next: NextFunction): void => {
    const stateCookie = getCookieValue(req, 'googleOAuthState');
    const stateQuery = typeof req.query.state === 'string' ? req.query.state : undefined;
    const stateCookieBuffer = stateCookie ? Buffer.from(stateCookie) : undefined;
    const stateQueryBuffer = stateQuery ? Buffer.from(stateQuery) : undefined;
    res.clearCookie('googleOAuthState', googleOAuthStateCookieOptions);

    if (
        !stateCookieBuffer ||
        !stateQueryBuffer ||
        stateCookieBuffer.length !== stateQueryBuffer.length ||
        !crypto.timingSafeEqual(stateCookieBuffer, stateQueryBuffer)
    ) {
        res.status(400).json({ error: 'Invalid OAuth state' });
        return;
    }

    passport.authenticate('google', { session: false }, (error: unknown, user: Express.User | false | null) => {
        if (error) {
            console.error('Google OAuth callback error:', error);
            res.status(500).json({ error: 'Google login failed' });
            return;
        }

        if (!user) {
            res.status(401).json({ error: 'Google authentication failed' });
            return;
        }

        void finishGoogleLogin(user, res);
    })(req, res, next);
};

export const setTargetRole = async (req: Request, res: Response) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({
                error: 'User is not authenticated'
            });
        }

        const user = await db.orm.public.User.where({ id: userId }).first();

        if (!user) {
            return res.status(404).json({
                error: 'User not found'
            });
        }

        const parsed = targetRoleSchema.safeParse(req.body);

        if (!parsed.success) {
            return res.status(400).json({
                error: 'Invalid target role'
            });
        }

        const role = parsed.data.role.replace(/\s+/g, ' ').trim();
        const roleKey = (value: string) => value.toLowerCase().replace(/[_\s-]+/g, ' ').replace(/\s+/g, ' ').trim();
        const benchmarks = await db.orm.public.RoleSkill.all();
        const canonicalRole = benchmarks.find(
            (benchmark) => roleKey(benchmark.role) === roleKey(role)
        )?.role;
        if (!canonicalRole) {
            return res.status(400).json({
                error: 'Choose a role with an available industry benchmark'
            });
        }

        const existingTargets = await db.orm.public.TargetRole.where({ userId }).all();
        let targetRole;
        if (existingTargets.length) {
            for (const existingTarget of existingTargets) {
                await db.orm.public.TargetRole.where({ id: existingTarget.id }).update({
                    role: canonicalRole
                });
            }
            targetRole = { ...existingTargets[0], role: canonicalRole };
        } else {
            targetRole = await db.orm.public.TargetRole.create({
                id: crypto.randomUUID(),
                userId,
                role: canonicalRole
            });
        }

        return res.status(200).json({
            targetRole
        });

    } catch (err: any) {
        console.error('Target role error:', err);
        return res.status(500).json({
            error: 'Failed to set target role'
        });
    }
};

export const targertRole = setTargetRole;