import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, auth } from "../../firebase";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Settings as SettingsIcon, Save, ShieldCheck, History, UploadCloud, FileText, Plus, Trophy, Database } from "lucide-react";
import { useUser } from "../../context/UserContext";
import { logAudit, listRecentAuditLogs, type AuditLogEntry } from "../../services/auditLogDB";
import { seedLeaderboardFromAttempts } from "../../utils/seedDemoData";
import { apiClient } from "../../services/apiClient";
import { checkSupabaseHealth } from "../../lib/supabase";
import { checkDataConnectHealth } from "../../services/dataConnectService";

export default function Settings() {
  const { user } = useUser();
  const [announcement, setAnnouncement] = useState("");
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [requireQuestionReview, setRequireQuestionReview] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [rebuildingLB, setRebuildingLB] = useState(false);
  const [infraStatus, setInfraStatus] = useState<{
    express: string;
    redis: { connected: boolean; configured: boolean; mode: string; provider?: string; latencyMs?: number | null; stats?: { hits: number; misses: number }; error?: string | null };
    supabase: { configured: boolean; connected: boolean; tablesReady: boolean; url: string; error?: string };
    sqlConnect: { service: string; connected: boolean; error?: string };
  } | null>(null);

  const checkDatabases = async () => {
    const [apiRes, supaRes, dcRes] = await Promise.all([
      apiClient.getHealth(),
      checkSupabaseHealth(),
      checkDataConnectHealth(),
    ]);
    const r = apiRes?.services?.redis;
    setInfraStatus({
      express: apiRes?.status || "offline",
      redis: {
        connected: Boolean(r?.connected),
        configured: Boolean(r?.configured),
        mode: r?.mode || "in-memory-engine",
        provider: r?.provider,
        latencyMs: r?.latencyMs ?? null,
        stats: r?.stats,
        error: r?.error || null,
      },
      supabase: supaRes,
      sqlConnect: dcRes,
    });
  };

  useEffect(() => {
    checkDatabases();
  }, []);

  useEffect(() => {
    if (!auth.currentUser) {
      setLoaded(true);
      return;
    }
    getDoc(doc(db, "platform", "config"))
      .then((snap) => {
        if (snap.exists()) {
          const d = snap.data() as any;
          setAnnouncement(d.announcement || "");
          setMaintenanceMode(!!d.maintenanceMode);
          setRequireQuestionReview(!!d.requireQuestionReview);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
    listRecentAuditLogs(20).then(setLogs);
  }, []);

  const save = async () => {
    await setDoc(doc(db, "platform", "config"), { announcement, maintenanceMode, requireQuestionReview }, { merge: true });
    logAudit(user!.uid, user!.name, "settings.save", `Updated platform settings (review: ${requireQuestionReview}, maintenance: ${maintenanceMode})`);
    toast.success("Saved.");
    listRecentAuditLogs(20).then(setLogs);
  };

  if (!loaded) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-2"><SettingsIcon className="text-brand" size={20} /><h1 className="text-2xl font-bold text-slate-900 dark:text-white">Platform Settings</h1></div>
      <div className="space-y-4 mt-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-5">
        <div>
          <label className="text-xs text-slate-500 block mb-1">Platform-wide announcement</label>
          <textarea className="input w-full" rows={3} value={announcement} onChange={(e) => setAnnouncement(e.target.value)} placeholder="Shown as a dismissible banner to everyone" />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={maintenanceMode} onChange={(e) => setMaintenanceMode(e.target.checked)} />
          Maintenance mode <span className="text-xs text-slate-400">(blocks everyone except Admins)</span>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked={requireQuestionReview} onChange={(e) => setRequireQuestionReview(e.target.checked)} />
          <ShieldCheck size={14} className="text-brand" /> Require Admin approval for teacher-uploaded questions
        </label>
        <button onClick={save} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-white text-sm font-semibold shadow-md shadow-brand/20"><Save size={14} /> Save</button>
      </div>

      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-white/10">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">Add Real Question Bank Data</p>
        <p className="text-xs text-slate-500 mb-3">Upload questions manually, import bulk question sheets via CSV, or parse official NTA exam papers via PDF import.</p>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/import" className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-white text-sm font-semibold shadow-sm hover:opacity-90 transition-opacity">
            <UploadCloud size={15} /> CSV Bulk Import
          </Link>
          <Link to="/admin/import/pdf" className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-white/10 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <FileText size={15} className="text-brand" /> PDF Question Parser
          </Link>
          <Link to="/admin/questions" className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-white/10 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <Plus size={15} /> Manage Question Bank
          </Link>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">Rebuild Leaderboard</p>
        <p className="text-xs text-slate-500 mb-3">Recalculates all-time rankings from existing test attempts.</p>
        <button onClick={async()=>{setRebuildingLB(true);const n=await seedLeaderboardFromAttempts();toast.success(`Rebuilt ${n} leaderboard entries.`);setRebuildingLB(false);}} disabled={rebuildingLB} className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-white/10 text-sm font-medium disabled:opacity-50"><Trophy size={15} className="text-amber-500" /> {rebuildingLB?"Rebuilding...":"Rebuild Leaderboard"}</button>
      </div>

      {/* Database & Cloud Connections */}
      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-white/10">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Database size={16} className="text-brand" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Database &amp; Cloud Connections</p>
          </div>
          <button onClick={checkDatabases} className="text-xs font-semibold text-brand hover:underline">Recheck</button>
        </div>
        {infraStatus ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 space-y-1">
              <div className="font-bold flex items-center justify-between text-slate-900 dark:text-white">
                <span>Express API</span>
                <span className={infraStatus.express === "healthy" ? "text-emerald-500" : "text-rose-500"}>{infraStatus.express}</span>
              </div>
              <p className="text-slate-500 dark:text-slate-400">REST API + Atomic Store</p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 space-y-1">
              <div className="font-bold flex items-center justify-between text-slate-900 dark:text-white">
                <span>Redis Cache</span>
                <span className={infraStatus.redis.connected ? "text-emerald-500" : "text-amber-500"}>
                  {infraStatus.redis.connected ? "Connected" : "In-Memory"}
                </span>
              </div>
              <p className="text-slate-500 dark:text-slate-400 truncate">
                {infraStatus.redis.connected
                  ? `${infraStatus.redis.mode}${infraStatus.redis.latencyMs != null ? ` (${infraStatus.redis.latencyMs}ms)` : ""}`
                  : infraStatus.redis.error || infraStatus.redis.mode}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 space-y-1">
              <div className="font-bold flex items-center justify-between text-slate-900 dark:text-white">
                <span>Supabase PostgreSQL</span>
                <span className={infraStatus.supabase.tablesReady ? "text-emerald-500" : infraStatus.supabase.connected ? "text-amber-500" : "text-rose-500"}>
                  {infraStatus.supabase.tablesReady ? "Ready" : infraStatus.supabase.connected ? "Needs Schema" : "Offline"}
                </span>
              </div>
              <p className="text-slate-500 dark:text-slate-400 truncate">{infraStatus.supabase.error || infraStatus.supabase.url}</p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 space-y-1">
              <div className="font-bold flex items-center justify-between text-slate-900 dark:text-white">
                <span>Firebase SQL Connect</span>
                <span className={infraStatus.sqlConnect.connected ? "text-emerald-500" : "text-amber-500"}>
                  {infraStatus.sqlConnect.connected ? "Live" : "SDK Ready"}
                </span>
              </div>
              <p className="text-slate-500 dark:text-slate-400 truncate">{infraStatus.sqlConnect.error || `${infraStatus.sqlConnect.service} ready`}</p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400">Checking services...</p>
        )}
      </div>

      <div className="flex items-center gap-2 mt-8 mb-3">
        <History size={16} className="text-brand" />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Recent Activity</p>
      </div>
      <div className="space-y-1.5">
        {logs.map((l) => (
          <div key={l.id} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <span className="text-slate-600 dark:text-slate-300">{l.details}</span>
            <span className="text-slate-400 shrink-0 ml-3">{l.actorName} · {new Date(l.createdAt).toLocaleString()}</span>
          </div>
        ))}
        {logs.length === 0 && <p className="text-xs text-slate-500">No activity recorded yet.</p>}
      </div>
    </div>
  );
}
