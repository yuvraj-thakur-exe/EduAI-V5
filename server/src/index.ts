import { config } from "./config/env.js";
import { localStore } from "./db/localStore.js";
import { app, ensureBackendInitialized } from "./app.js";

async function startServer() {
  console.log("=================================================");
  console.log("   Entrance Arena Enterprise Backend v2.1");
  console.log("=================================================");

  await ensureBackendInitialized();

  const seededStats = localStore.listQuestions({ limit: 1 });
  console.log(
    `[LocalStore] Ready with ${seededStats.pagination.total} active questions & ${localStore.listExams().length} mock exams.`
  );

  const server = app.listen(config.port, () => {
    console.log(`[HTTP] Server listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    console.log("\n[HTTP] Gracefully shutting down...");
    server.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

startServer();
