import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, TrendingUp, Target, ClipboardList, BarChart3, Trophy } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useUser } from "../context/UserContext";
import { buildStudentAnalytics, type StudentAnalytics } from "../services/analyticsDB";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, RadarChart, Radar, PolarGrid, PolarAngleAxis } from "recharts";

export default function StudentAnalyticsPage() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [data, setData] = useState<StudentAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    buildStudentAnalytics(user.uid).then(setData).finally(()=>setLoading(false));
  }, [user?.uid]);

  if (loading) return <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center"><div className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin"/></div>;
  if (!data) return null;

  const subjectData = Object.entries(data.subjectAccuracy).map(([sub,acc])=>({ subject: sub, accuracy: acc.total ? Math.round((acc.correct/acc.total)*100) : 0 }));
  const tooltipStyle = { backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, color: "#f8fafc" };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 max-w-2xl mx-auto pb-24">
      <button onClick={()=>navigate(-1)} className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-5 text-sm"><ArrowLeft size={16}/>Back</button>
      <div className="flex items-center gap-2 mb-6"><TrendingUp className="text-brand" size={22}/><h1 className="text-xl font-bold text-slate-900 dark:text-white">My Analytics</h1></div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          {label:"Tests",val:data.totalTests,Icon:ClipboardList,cls:"text-blue-500 dark:text-blue-400"},
          {label:"Avg Score",val:data.avgScore,Icon:BarChart3,cls:"text-emerald-500 dark:text-emerald-400"},
          {label:"Accuracy",val:`${data.avgAccuracy}%`,Icon:Target,cls:"text-purple-500 dark:text-purple-400"},
          {label:"Best Rank",val:data.bestRank?`#${data.bestRank}`:"—",Icon:Trophy,cls:"text-amber-500 dark:text-amber-400"},
        ].map((s,i)=>(
          <motion.div key={s.label} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*0.05}}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-center">
            <div className="flex justify-center mb-1.5"><s.Icon size={20} className={s.cls}/></div>
            <p className="text-lg font-extrabold text-brand">{s.val}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">{s.label}</p>
          </motion.div>
        ))}
      </div>

      {data.weeklyScores.length > 1 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-4 mb-4 h-56">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3">Score Trend (weekly)</p>
          <ResponsiveContainer width="100%" height={176} minWidth={1}>
            <LineChart data={data.weeklyScores}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15}/>
              <XAxis dataKey="week" fontSize={9} stroke="#94a3b8"/><YAxis fontSize={9} stroke="#94a3b8"/>
              <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: "#f8fafc" }}/>
              <Line type="monotone" dataKey="avg" stroke="#ff6b00" strokeWidth={2} dot={{r:3}}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {subjectData.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-4 mb-4 h-56">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3">Subject Accuracy</p>
          <ResponsiveContainer width="100%" height={176} minWidth={1}>
            <BarChart data={subjectData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15}/>
              <XAxis dataKey="subject" fontSize={10} stroke="#94a3b8"/><YAxis unit="%" fontSize={10} domain={[0,100]} stroke="#94a3b8"/>
              <Tooltip formatter={(v:any)=>`${v}%`} contentStyle={tooltipStyle} itemStyle={{ color: "#f8fafc" }}/>
              <Bar dataKey="accuracy" fill="#6366f1" radius={[4,4,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {subjectData.length === 0 && data.totalTests === 0 && (
        <div className="text-center py-12 text-slate-500 dark:text-slate-400">
          <Target size={32} className="mx-auto mb-2 opacity-40"/>
          <p className="text-sm">Take some tests to see your analytics.</p>
        </div>
      )}
    </div>
  );
}
