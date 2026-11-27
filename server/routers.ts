import { router } from "./_core/trpc";
import { marketplaceRouter } from "./marketplace-router";

export const appRouter = router({
  marketplace: marketplaceRouter,
});

export type AppRouter = typeof appRouter;
