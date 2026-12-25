import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  register,
  login,
  me,
  firebaseLogin
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

const createAuthLimiter = (limit, message) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message }
});

const registerLimiter = createAuthLimiter(5, 'Too many registration attempts. Try again later.');
const loginLimiter = createAuthLimiter(10, 'Too many login attempts. Try again later.');
const firebaseLimiter = createAuthLimiter(20, 'Too many authentication attempts. Try again later.');

router.post('/register', registerLimiter, register);
router.post('/login', loginLimiter, login);
router.post('/firebase', firebaseLimiter, firebaseLogin);
router.get('/me', protect, me);

export default router;
