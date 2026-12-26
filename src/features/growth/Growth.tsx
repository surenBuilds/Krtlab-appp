import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle } from '../../lib/firebase';

const empty = { goal: '', level: '', hours: '', steps: [] as any[], current: 0, lesson: null as any, quiz: null as any, picked: {} as Record<number, number>, checked: false, weak: [] as string[], strong: [] as string[], done: [] as string[], opps: null as any };
const btn = 'px-4 py-2 rounded-xl bg-primary text-white font-bold disabled:opacity-50';

function Sources({ r }: { r: { text: string; sources: { url: string; title: string }[] } }) {
  return <div className="space-y-2">
    <p className="whitespace-pre-wrap">{r.text}</p>
    {r.sources.length ? <ul className="list-disc pl-5 text-sm">{r.sources.map(s => <li key={s.url}><a className="underline break-all" href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul>
      : <p className="text-sm text-red-600">Աղբյուր չի գտնվել. տեղեկությունը ստուգեք ինքներդ։</p>}
  </div>;
}

export default function Growth() {
  const [user, setUser] = useState<User | null>(null);
  const [s, setS] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const key = user && `krtlab-growth-${user.uid}`;

  useEffect(() => onAuthStateChanged(auth, u => {
    setUser(u);
    let saved = {};
    try { if (u) saved = JSON.parse(localStorage.getItem(`krtlab-growth-${u.uid}`) || '{}'); } catch {}
    setS({ ...empty, ...saved });
  }), []);

  const save = (patch: Partial<typeof empty>) => setS(prev => {
    const next = { ...prev, ...patch };
    try { if (key) localStorage.setItem(key, JSON.stringify(next)); } catch {}
    return next;
  });

  const ask = async (endpoint: string, body: object) => {
    setBusy(true); setError('');
    try {
      const r = await fetch(`/api/gemini/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error();
      return await r.json();
    } catch { setError('Չստացվեց, փորձեք կրկին։'); return null; }
    finally { setBusy(false); }
  };

  const roadmap = async () => { const r = await ask('growthRoadmap', s); if (r?.steps?.length) save({ steps: r.steps, current: 0, done: [], lesson: null, quiz: null }); };
  const lesson = async (i: number) => { const r = await ask('growthLesson', { goal: s.goal, step: s.steps[i], weak: s.weak }); if (r) save({ current: i, lesson: r, quiz: null, picked: {}, checked: false }); };
  const quiz = async () => { const r = await ask('growthQuiz', { lesson: s.lesson.text }); if (r?.questions?.length) save({ quiz: r.questions, picked: {}, checked: false }); };
  const check = () => {
    const weak = new Set<string>(s.weak), strong = new Set<string>(s.strong);
    s.quiz.forEach((q: any, i: number) => {
      const ok = s.picked[i] === q.answer;
      (ok ? strong : weak).add(q.concept); (ok ? weak : strong).delete(q.concept);
    });
    save({ weak: [...weak], strong: [...strong], checked: true });
  };
  const opps = async () => { const r = await ask('growthOpportunities', s); if (r) save({ opps: r }); };

  if (!user) return <main className="max-w-2xl mx-auto p-6 space-y-4"><h1 className="text-2xl font-black">KrtLab. Աճի ուղի</h1><button className={btn} onClick={() => signInWithGoogle()}>Մուտք Google-ով</button></main>;

  return <main className="max-w-2xl mx-auto p-6 space-y-6">
    <a className="underline" href="/">← Կրթլաբ</a>
    <h1 className="text-2xl font-black">KrtLab. Աճի ուղի</h1>
    <p>Ես ձեր ԱԲ մենթորն եմ։ Ասեք նպատակը, և միասին կանցնենք քարտեզից մինչև իրական հնարավորություն։</p>
    {(['goal', 'level', 'hours'] as const).map(f => <input key={f} className="w-full border rounded-xl p-3" maxLength={300} value={s[f]} onChange={e => save({ [f]: e.target.value })}
      placeholder={{ goal: 'Ինչի՞ եք ուզում հասնել', level: 'Ի՞նչ գիտեք այսօր', hours: 'Շաբաթական քանի՞ ժամ ունեք' }[f]} />)}
    <button className={btn} disabled={busy || !s.goal} onClick={roadmap}>Կազմել քարտեզը</button>
    {busy && <p>Մենթորը աշխատում է…</p>}
    {error && <p className="text-red-600">{error}</p>}
    {s.steps.length > 0 && <p className="font-bold">Կատարված է {s.done.length}/{s.steps.reduce((n, x) => n + (x.tasks?.length || 0), 0)} առաջադրանք</p>}
    {s.steps.map((x, i) => <div key={i} className={`border rounded-xl p-3 ${i === s.current ? 'border-primary' : ''}`}><b>{i + 1}. {x.title}</b><p>{x.outcome}</p>{x.tasks?.map((t: string, j: number) => { const id = `${i}-${j}`; return <label key={id} className="block"><input type="checkbox" checked={s.done.includes(id)} onChange={() => save({ done: s.done.includes(id) ? s.done.filter(d => d !== id) : [...s.done, id] })} /> {t}</label>; })}<button className="underline" disabled={busy} onClick={() => lesson(i)}>Կազմել դասը</button></div>)}
    {s.lesson && <section className="space-y-3"><Sources r={s.lesson} /><button className={btn} disabled={busy} onClick={quiz}>Ստուգել գիտելիքս</button></section>}
    {s.quiz?.map((q: any, i: number) => <fieldset key={i} className="space-y-1"><legend className="font-bold">{q.q}</legend>{q.options.map((o: string, j: number) => <label key={j} className="block"><input type="radio" name={`q${i}`} checked={s.picked[i] === j} disabled={s.checked} onChange={() => save({ picked: { ...s.picked, [i]: j } })} /> {o}{s.checked && j === q.answer ? ' ✓' : ''}</label>)}</fieldset>)}
    {s.quiz && !s.checked && <button className={btn} disabled={Object.keys(s.picked).length < s.quiz.length} onClick={check}>Ավարտել թեստը</button>}
    {(s.weak.length > 0 || s.strong.length > 0) && <section><p><b>Ուժեղ կողմեր՝</b> {s.strong.join(', ') || '—'}</p><p><b>Կրկնելու են՝</b> {s.weak.join(', ') || '—'}</p></section>}
    {s.steps.length > 0 && <section className="space-y-3"><button className={btn} disabled={busy} onClick={opps}>Գտնել հնարավորություններ</button>{s.opps && <><Sources r={s.opps} /><p className="text-sm text-slate-500">Դիմելուց առաջ ստուգեք ժամկետն ու պայմանները աղբյուրում։</p></>}</section>}
  </main>;
}
