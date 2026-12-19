import { Router } from "express";
import {
  modelManifestHandler,
  appLatestHandler,
  termsHandler,
  privacyHandler,
  resetRedirectHandler,
} from "../controllers/public.controller";

const router = Router();

router.get("/model/manifest", modelManifestHandler);
router.get("/app/latest", appLatestHandler);
router.get("/legal/terms", termsHandler);
router.get("/legal/privacy", privacyHandler);
router.get("/r/reset", resetRedirectHandler);

export default router;
