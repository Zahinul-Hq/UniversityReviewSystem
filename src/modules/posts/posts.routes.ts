import { Router } from "express";

import { requireAuth } from "../auth/auth.session.js";
import {
  createPostHandler,
  deletePostHandler,
  getPostHandler,
  listPostsHandler,
  listTagsHandler,
  reportPostHandler,
  votePostHandler,
} from "./posts.handler.js";
import { createPostRateLimit } from "./posts.rate-limit.js";

export const postsRouter = Router();

const limitCreatePost = createPostRateLimit({
  bucket: "create-post",
  limit: 10,
  windowMs: 60 * 60 * 1000,
});

const limitVote = createPostRateLimit({
  bucket: "vote-post",
  limit: 60,
  windowMs: 60 * 1000,
});

const limitReport = createPostRateLimit({
  bucket: "report-post",
  limit: 10,
  windowMs: 60 * 60 * 1000,
});

postsRouter.get("/tags", listTagsHandler);
postsRouter.get("/", listPostsHandler);
postsRouter.get("/:postId", getPostHandler);
postsRouter.post("/", requireAuth, limitCreatePost, createPostHandler);
postsRouter.delete("/:postId", requireAuth, deletePostHandler);
postsRouter.post("/:postId/vote", requireAuth, limitVote, votePostHandler);
postsRouter.post("/:postId/report", requireAuth, limitReport, reportPostHandler);
