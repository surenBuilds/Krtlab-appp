import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle } from '../../lib/firebase';
import tasks from './tasks.json';

export default function Pilot() {
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const call = async (u: User, body?: object) => {
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/pilot', {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await u.getIdToken()}` },
        body: body && JSON.stringify(body),
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error);
      setData((d: any) => ({ ...d, ...json }));
    } catch (e: any) { setError(e.message || 'Սխալ'); }
    setBusy(false);
  };
  useEffect(() => onAuthStateChanged(auth, u => { setUser(u); setData(null); if (u) call(u); }), []);

  return (
    <main className="max-w-2xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-black">KrtLab. մարքեթինգի AI հմտությունների գնահատում</h1>
      <p className="text-sm text-slate-500">Պատասխանները գնահատում է AI-ը։ Դրանք տեսնում են ձեր պիլոտի կազմակերպիչները։ Գաղտնի տվյալներ մի գրեք։</p>
      {!user && <button className="px-4 py-2 rounded-xl bg-primary text-white" onClick={() => signInWithGoogle()}>Մուտք Google-ով</button>}
      {error && <p className="text-red-600">{error}</p>}
      {busy && <p>Խնդրում ենք սպասել…</p>}
      {user && data && !data.isAdmin && !data.results.length && <>
        {tasks.map(t => (
          <label key={t.id} className="block space-y-2">
            <b>{t.title}</b><span className="block">{t.text}</span>
            <textarea className="w-full border rounded-xl p-3" rows={5} maxLength={4000} value={answers[t.id] || ''} onChange={e => setAnswers({ ...answers, [t.id]: e.target.value })} />
          </label>
        ))}
        <button disabled={busy} className="px-4 py-2 rounded-xl bg-primary text-white disabled:opacity-50" onClick={() => call(user, { answers })}>Հանձնել (մեկ անգամ)</button>
      </>}
      {data?.results.map((r: any) => (
        <section key={r.email} className="border rounded-2xl p-4 space-y-2">
          <b>{r.email} · {r.total}/15</b>
          {r.items.map((x: any, i: number) => (
            <div key={i}>
              <p>{tasks[i].title} — {x.score}/5. {x.feedback}</p>
              {data.isAdmin && <p className="text-sm text-slate-500 whitespace-pre-wrap">{r.answers[i]}</p>}
            </div>
          ))}
          <ul className="list-disc pl-5">{r.plan.map((p: string, i: number) => <li key={i}>{p}</li>)}</ul>
        </section>
      ))}
    </main>
  );
}
