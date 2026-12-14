import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { db } from '../prisma/db.js';

declare global {
    namespace Express {
        interface User {
            id: string;
            fullName: string | null;
            email: string;
            password: string;
        }
    }
}

export const isGoogleOAuthConfigured = () =>
    Boolean(
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.GOOGLE_CALLBACK_URL
    );

export const configurePassport = () => {
    if (!isGoogleOAuthConfigured()) {
        return;
    }

    passport.use(
        'google',
        new GoogleStrategy(
            {
                clientID: process.env.GOOGLE_CLIENT_ID!,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
                callbackURL: process.env.GOOGLE_CALLBACK_URL!,
                userProfileURL: 'https://openidconnect.googleapis.com/v1/userinfo'
            },
            async (_accessToken, _refreshToken, profile, done) => {
                try {
                    const email = profile.emails?.find((profileEmail) => profileEmail.verified)?.value;
                    if (!email) {
                        done(null, false);
                        return;
                    }

                    let user = await db.orm.public.User.where({ email }).first();
                    if (!user) {
                        const password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
                        user = await db.orm.public.User.create({
                            id: crypto.randomUUID(),
                            email,
                            password,
                            fullName: profile.displayName ?? null
                        });
                    }

                    done(null, user);
                } catch (error: unknown) {
                    done(error);
                }
            }
        )
    );
};
