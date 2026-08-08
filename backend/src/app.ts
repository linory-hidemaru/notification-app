import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import { eventsRouter } from "./routes/events";
import { channelsRouter } from "./routes/channels";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/events", eventsRouter);
  app.use("/channels", channelsRouter);

  app.use((req: Request, res: Response) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "route not found" } });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "internal server error" } });
  });

  return app;
}
