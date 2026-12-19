import { Router } from "express";
import { validateBody } from "../middleware/validate.middleware";
import {
  signupSchema,
  verifyEmailSchema,
  resendCodeSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  logoutSchema,
  googleSignInSchema,
  githubExchangeSchema,
} from "../schemas/auth.schema";
import {
  signupLimiter,
  loginLimiter,
  verifyLimiter,
  resendLimiter,
  refreshLimiter,
  forgotPasswordLimiter,
} from "../middleware/rateLimit.middleware";
import { requireAuth } from "../middleware/auth.middleware";
import {
  signupHandler,
  verifyEmailHandler,
  resendCodeHandler,
  loginHandler,
  refreshHandler,
  forgotPasswordHandler,
  resetPasswordHandler,
  logoutHandler,
  logoutAllHandler,
  googleSignInHandler,
  githubStartHandler,
  githubCallbackHandler,
  githubExchangeHandler,
} from "../controllers/auth.controller";

const router = Router();

router.post("/signup", signupLimiter, validateBody(signupSchema), signupHandler);
router.post("/verify-email", verifyLimiter, validateBody(verifyEmailSchema), verifyEmailHandler);
router.post("/resend-code", resendLimiter, validateBody(resendCodeSchema), resendCodeHandler);
router.post("/login", loginLimiter, validateBody(loginSchema), loginHandler);
router.post("/refresh", refreshLimiter, validateBody(refreshSchema), refreshHandler);
router.post("/forgot-password", forgotPasswordLimiter, validateBody(forgotPasswordSchema), forgotPasswordHandler);
router.post("/reset-password", validateBody(resetPasswordSchema), resetPasswordHandler);
router.post("/logout", validateBody(logoutSchema), logoutHandler);
router.post("/logout-all", requireAuth, logoutAllHandler);
router.post("/google", loginLimiter, validateBody(googleSignInSchema), googleSignInHandler);
router.get("/github/start", githubStartHandler);
router.get("/github/callback", githubCallbackHandler);
router.post("/github/exchange", loginLimiter, validateBody(githubExchangeSchema), githubExchangeHandler);

export default router;
