import { Response, NextFunction } from "express";
import * as meService from "../services/me.service";
import * as settingsService from "../services/settings.service";
import { AuthedRequest } from "../middleware/auth.middleware";

export async function getMeHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const user = await meService.getMe(req.userId!);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function patchMeHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const user = await meService.updateName(req.userId!, req.body.name);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function changePasswordHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    await meService.changePassword(req.userId!, req.sessionId!, req.body.currentPassword, req.body.newPassword);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function listIdentitiesHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const identities = await meService.listIdentities(req.userId!);
    res.status(200).json(identities);
  } catch (err) {
    next(err);
  }
}

export async function listSessionsHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const sessions = await meService.listSessions(req.userId!, req.sessionId!);
    res.status(200).json(sessions);
  } catch (err) {
    next(err);
  }
}

export async function revokeSessionHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    await meService.revokeSession(req.userId!, req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function deleteMeHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    await meService.deleteAccount(req.userId!, req.sessionId!, req.body.confirm, req.body.password);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function getSettingsHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const result = await settingsService.getSettings(req.userId!);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function putSettingsHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const result = await settingsService.putSettings(req.userId!, req.body.baseVersion, req.body.settings);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
