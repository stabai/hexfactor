import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storageRouter from "./storage";
import gameRouter from "./game";
import flipbooksRouter from "./flipbooks";
import meRouter from "./me";
import debugRouter from "./debug";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use(gameRouter);
router.use(flipbooksRouter);
router.use(meRouter);

if (process.env.NODE_ENV !== "production") {
  router.use(debugRouter);
  // eslint-disable-next-line no-console
  console.warn(
    "[debug] /api/debug/* routes are ENABLED (NODE_ENV=" +
      (process.env.NODE_ENV ?? "<unset>") +
      "). These routes let signed-in users override their own flipbook unlocks. Set NODE_ENV=production to disable.",
  );
}

export default router;
