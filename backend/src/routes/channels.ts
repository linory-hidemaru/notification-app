import { Router } from "express";
import { channelInputSchema } from "../schemas/channel";
import * as channelsRepo from "../repositories/channelsRepository";
import { conflictError, notFoundError, validationError } from "./errors";

export const channelsRouter = Router();

channelsRouter.get("/", async (_req, res, next) => {
  try {
    const channels = await channelsRepo.listChannels();
    res.json(channels);
  } catch (err) {
    next(err);
  }
});

channelsRouter.post("/", async (req, res, next) => {
  try {
    const parsed = channelInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(validationError(parsed.error));
    }
    const created = await channelsRepo.createChannel(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

channelsRouter.put("/:channelId", async (req, res, next) => {
  try {
    const parsed = channelInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(validationError(parsed.error));
    }
    const updated = await channelsRepo.updateChannel(req.params.channelId, parsed.data);
    if (!updated) {
      return res.status(404).json(notFoundError("channel"));
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

channelsRouter.delete("/:channelId", async (req, res, next) => {
  try {
    const existing = await channelsRepo.getChannel(req.params.channelId);
    if (!existing) {
      return res.status(404).json(notFoundError("channel"));
    }
    const referenced = await channelsRepo.isChannelReferenced(req.params.channelId);
    if (referenced) {
      return res
        .status(400)
        .json(conflictError("channel is referenced by one or more events and cannot be deleted"));
    }
    await channelsRepo.deleteChannel(req.params.channelId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
