import { Router } from "express";
import { eventInputSchema } from "../schemas/event";
import * as eventsRepo from "../repositories/eventsRepository";
import * as logsRepo from "../repositories/sendLogsRepository";
import { notFoundError, validationError } from "./errors";

export const eventsRouter = Router();

eventsRouter.get("/", async (req, res, next) => {
  try {
    const { category, recurrence_type, enabled } = req.query;
    const events = await eventsRepo.listEvents({
      category: typeof category === "string" ? category : undefined,
      recurrence_type: typeof recurrence_type === "string" ? recurrence_type : undefined,
      enabled: enabled === undefined ? undefined : enabled === "true",
    });
    res.json(events);
  } catch (err) {
    next(err);
  }
});

eventsRouter.post("/", async (req, res, next) => {
  try {
    const parsed = eventInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(validationError(parsed.error));
    }
    const created = await eventsRepo.createEvent(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

eventsRouter.put("/:eventId", async (req, res, next) => {
  try {
    const parsed = eventInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(validationError(parsed.error));
    }
    const updated = await eventsRepo.updateEvent(req.params.eventId, parsed.data);
    if (!updated) {
      return res.status(404).json(notFoundError("event"));
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

eventsRouter.delete("/:eventId", async (req, res, next) => {
  try {
    const deleted = await eventsRepo.deleteEvent(req.params.eventId);
    if (!deleted) {
      return res.status(404).json(notFoundError("event"));
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

eventsRouter.get("/:eventId/logs", async (req, res, next) => {
  try {
    const event = await eventsRepo.getEvent(req.params.eventId);
    if (!event) {
      return res.status(404).json(notFoundError("event"));
    }
    const limitParam = req.query.limit;
    const limit = limitParam ? Math.min(Number(limitParam), 100) : 20;
    const logs = await logsRepo.getLogsByEvent(req.params.eventId, limit);
    res.json({ event_id: req.params.eventId, logs });
  } catch (err) {
    next(err);
  }
});
