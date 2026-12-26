import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Briefcase, Heart, Globe, MapPin, Send, Sparkles, Search, Filter, DollarSign, Clock, Star, BookOpen, Users, ExternalLink } from "lucide-react";
import { cn } from "../../lib/utils";
import { useUserProfile } from "../../hooks/useUserProfile";
import { SKILL_DEFINITIONS } from "../../data/skillMappings";
import { toast } from "sonner";
import { addDoc, collection, getDocs } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import type { GrowthProfile } from "../../types/learner";

interface Opportunity {
  id: string; type: "job" | "volunteer" | "internship" | "freelance" | "scholarship" | "mentorship";
  title: string; organization: string; location: string; description: string;
  skillsRequired: string[]; matchScore: number; compensation?: string; deadline?: string;
  link?: string; isRemote: boolean;
}

export const OpportunitiesMarket: React.FC = () => {
  const { profile } = useUserProfile();
  const gp = profile as unknown as GrowthProfile;
  const userStrengths = gp?.strengths || [];
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Opportunity[]>([]);
  const [draft, setDraft] = useState({ type: "volunteer", title: "", organization: "", location: "", description: "", skills: "", link: "", deadline: "" });
  // UI hint only: Firestore rules are what actually restrict writing.
  const isAdmin = auth.currentUser?.email === "surenhambartsumyan7@gmail.com";
  const load = () => getDocs(collection(db, "opportunities"))
    .then((snap) => setItems(snap.docs.map((d) => ({ skillsRequired: [], ...(d.data() as any), id: d.id }))))
    .catch(() => toast.error("Չհաջողվեց բեռնել հնարավորությունները"));
  React.useEffect(() => { load(); }, []);
  const publish = async () => {
    const { skills, ...rest } = draft;
    if (!draft.title || !draft.organization || !/^https:\/\//.test(draft.link)) { toast.error("Լրացրեք անունը, կազմակերպությունը և https հղումը"); return; }
    try {
      await addDoc(collection(db, "opportunities"), { ...rest, skillsRequired: skills.split(",").map((x) => x.trim()).filter(Boolean), isRemote: /remote|հեռավար/i.test(draft.location) });
      toast.success("Ավելացվեց"); setDraft({ ...draft, title: "", description: "", link: "" }); load();
    } catch { toast.error("Չհաջողվեց ավելացնել"); }
  };

  const opportunities = useMemo(() => {
    return items.filter((o) => !o.deadline || o.deadline >= new Date().toISOString().slice(0, 10)).map((o) => {
      const matched = o.skillsRequired.filter((s) => userStrengths.includes(s)).length;
      const score = o.skillsRequired.length > 0 ? Math.round((matched / o.skillsRequired.length) * 100) : 0;
      return { ...o, matchScore: score };
    }).filter((o) => filter === "all" || o.type === filter).filter((o) => !search || o.title.toLowerCase().includes(search.toLowerCase()) || o.organization.toLowerCase().includes(search.toLowerCase())).sort((a, b) => b.matchScore - a.matchScore);
  }, [items, userStrengths, filter, search]);

  const typeIcons: Record<string, any> = { job: Briefcase, volunteer: Heart, internship: BookOpen, freelance: DollarSign, scholarship: Star, mentorship: Users };
  const typeLabels: Record<string, string> = { job: "Job", volunteer: "Volunteer", internship: "Internship", freelance: "Freelance", scholarship: "Scholarship", mentorship: "Mentorship" };
  const types = ["all", "job", "internship", "volunteer", "freelance", "scholarship", "mentorship"];

  return (<div className="space-y-8">
    <div><h2 className="text-4xl font-black text-slate-900 flex items-center gap-3"><Globe className="text-primary" size={32}/>Opportunities</h2><p className="text-slate-500 mt-2">{userStrengths.length ? `Matched to your ${userStrengths.length} skills` : "Jobs, volunteer work, scholarships — matched to your skills"}</p></div>

    <div className="flex gap-3 flex-wrap"><input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search opportunities..." className="flex-1 px-5 py-3 bg-white border-2 border-slate-100 rounded-2xl outline-none focus:border-primary font-medium" />
      {types.map((t) => (<button key={t} onClick={() => setFilter(t)} className={cn("px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider transition-all", filter === t ? "bg-slate-900 text-white" : "bg-white border border-slate-100 text-slate-500 hover:bg-slate-50")}>{typeLabels[t] || "All"}</button>))}</div>

    {isAdmin && <div className="bg-white rounded-3xl border p-5 grid gap-2 md:grid-cols-2">
      <select className="border rounded-xl p-2" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>{types.slice(1).map((t) => <option key={t} value={t}>{typeLabels[t]}</option>)}</select>
      {(["title", "organization", "location", "description", "skills", "link", "deadline"] as const).map((k) => (
        <input key={k} className="border rounded-xl p-2" type={k === "deadline" ? "date" : "text"} placeholder={k === "skills" ? "skills: ai-ml, marketing" : k} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
      ))}
      <button onClick={publish} className="py-2 bg-slate-900 text-white rounded-xl font-bold">Ավելացնել</button>
    </div>}
    {!opportunities.length && <p className="text-slate-500">Հաստատված հնարավորություններ դեռ չկան։</p>}

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {opportunities.map((o) => { const Icon = typeIcons[o.type] || Briefcase;
        return (<motion.div key={o.id} whileHover={{ y: -2 }} className="bg-white rounded-[2rem] border border-slate-100 p-6 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-start justify-between mb-3"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Icon className="text-primary" size={20}/></div><div><h4 className="font-black text-slate-900">{o.title}</h4><p className="text-xs text-slate-500">{o.organization}</p></div></div>
            <span className={cn("px-3 py-1 rounded-xl text-[10px] font-bold uppercase", o.matchScore >= 70 ? "bg-emerald-50 text-emerald-700" : o.matchScore >= 40 ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-500")}>{o.matchScore}% match</span>
          </div>
          <p className="text-sm text-slate-600 mb-3">{o.description}</p>
          <div className="flex items-center gap-3 text-xs text-slate-400 mb-3">
            <span className="flex items-center gap-1"><MapPin size={12}/>{o.location}</span>
            {o.compensation && <span className="flex items-center gap-1"><DollarSign size={12}/>{o.compensation}</span>}
            {o.isRemote && <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-600 font-bold">Remote</span>}
            {o.deadline && <span className="flex items-center gap-1"><Clock size={12}/>{o.deadline}</span>}
          </div>
          <div className="flex flex-wrap gap-1 mb-3">{o.skillsRequired.map((s) => (<span key={s} className={cn("px-2 py-0.5 rounded-lg text-[10px] font-bold", userStrengths.includes(s) ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-400")}>{SKILL_DEFINITIONS.find((d) => d.id === s)?.name || s}</span>))}</div>
          <button onClick={() => { if (o.link?.startsWith("https://")) window.open(o.link, "_blank", "noopener,noreferrer"); }} className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-all flex items-center justify-center gap-2"><Send size={14}/>Apply Now</button>
        </motion.div>);
      })}
    </div>
  </div>);
};
