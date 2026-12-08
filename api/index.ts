import { app, ensureBackendInitialized } from "../server/src/app.js";

export default async function handler(req: any, res: any) {
  await ensureBackendInitialized();
  return app(req, res);
}
