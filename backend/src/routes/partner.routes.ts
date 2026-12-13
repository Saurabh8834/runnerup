import { Router } from "express";
import { getPartnerPortalByToken, trackPartnerClick } from "../controllers/partner.controller.js";
import { asyncHandler } from "../utils/async-handler.js";

export const partnerRouter = Router();

partnerRouter.post("/track-click", asyncHandler(trackPartnerClick));
partnerRouter.get("/portal/:token", asyncHandler(getPartnerPortalByToken));
