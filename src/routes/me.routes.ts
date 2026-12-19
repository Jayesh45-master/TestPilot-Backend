import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware";
import { validateBody } from "../middleware/validate.middleware";
import { patchMeSchema, changePasswordSchema, deleteMeSchema } from "../schemas/me.schema";
import { putSettingsSchema } from "../schemas/settings.schema";
import {
  getMeHandler,
  patchMeHandler,
  changePasswordHandler,
  listIdentitiesHandler,
  listSessionsHandler,
  revokeSessionHandler,
  deleteMeHandler,
  getSettingsHandler,
  putSettingsHandler,
} from "../controllers/me.controller";

const router = Router();

router.use(requireAuth);

router.get("/", getMeHandler);
router.patch("/", validateBody(patchMeSchema), patchMeHandler);
router.post("/password", validateBody(changePasswordSchema), changePasswordHandler);
router.get("/identities", listIdentitiesHandler);
router.get("/sessions", listSessionsHandler);
router.delete("/sessions/:id", revokeSessionHandler);
router.get("/settings", getSettingsHandler);
router.put("/settings", validateBody(putSettingsSchema), putSettingsHandler);
router.delete("/", validateBody(deleteMeSchema), deleteMeHandler);

export default router;
