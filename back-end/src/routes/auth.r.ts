import { Router } from 'express';
import {
    getUser,
    getAvailableTargetRoles,
    googleOAuthCallback,
    login,
    logout,
    oauthLogin,
    refresh,
    register,
    setTargetRole
} from '../controller/auth/auth.c.js';
import { authMiddleware } from '../middleware/auth.m.js';

const authRouter = Router();

authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.post('/logout', logout);
authRouter.post('/refresh', refresh);
authRouter.get('/target-roles', getAvailableTargetRoles);
authRouter.get('/me', authMiddleware, getUser);
authRouter.get('/user', authMiddleware, getUser);
authRouter.post('/target-role', authMiddleware, setTargetRole);

authRouter.get('/google', (req, res, next) => {
    oauthLogin(req, res, next);
});
authRouter.get('/google/callback', (req, res, next) => {
    googleOAuthCallback(req, res, next);
});

export default authRouter;
