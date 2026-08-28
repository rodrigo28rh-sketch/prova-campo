import React, { useState } from 'react';
import { Cloud, KeyRound, LogIn, Mail, RefreshCw, X } from 'lucide-react';
import type { CloudSession } from '../utils/supabaseHttp';

interface Props {
  session: CloudSession | null;
  configured: boolean;
  busy: boolean;
  onSignIn: (email: string, password: string) => Promise<void>;
  onRecover: (email: string) => Promise<void>;
  onSignOut: () => void;
  onRestore: () => Promise<void>;
  onClose: () => void;
}

export const CloudAuthModal: React.FC<Props> = ({ session, configured, busy, onSignIn, onRecover, onSignOut, onRestore, onClose }) => {
  const [email, setEmail] = useState(session?.user.email ?? '');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage('');
    try { await onSignIn(email, password); } catch (error) { setMessage(error instanceof Error ? error.message : 'Falha ao entrar.'); }
  }

  async function recover() {
    if (!email.trim()) { setMessage('Informe o e-mail primeiro.'); return; }
    setMessage('');
    try { await onRecover(email); setMessage('Solicitação de recuperação enviada.'); } catch (error) { setMessage(error instanceof Error ? error.message : 'Falha ao solicitar recuperação.'); }
  }

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-5 text-slate-100">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-300 flex items-center justify-center"><Cloud size={20}/></div>
            <div><h2 className="font-black text-white">NUVEM PROVA CAMPO</h2><p className="text-xs text-slate-400">Supabase • RLS • Storage privado</p></div>
          </div>
          <button onClick={onClose} className="p-2 bg-slate-800 rounded-lg text-slate-300" aria-label="Fechar"><X size={17}/></button>
        </div>

        {!configured ? <div className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">Este build não contém a configuração pública do Supabase.</div> : session ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3">
              <p className="text-xs text-emerald-300 font-bold">CONECTADO</p>
              <p className="text-sm text-white mt-1 break-all">{session.user.email ?? session.user.id}</p>
            </div>
            <button disabled={busy} onClick={() => void onRestore()} className="w-full py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"><RefreshCw size={16}/> Recuperar evidências da nuvem</button>
            <button onClick={onSignOut} className="w-full py-2.5 rounded-xl bg-slate-800 border border-slate-700 font-bold text-sm">Sair da nuvem</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <label className="block"><span className="text-xs text-slate-400 font-semibold">E-mail</span><div className="mt-1 flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-xl px-3"><Mail size={15} className="text-slate-500"/><input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="w-full py-2.5 bg-transparent outline-none text-sm" autoComplete="email"/></div></label>
            <label className="block"><span className="text-xs text-slate-400 font-semibold">Senha</span><div className="mt-1 flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-xl px-3"><KeyRound size={15} className="text-slate-500"/><input type="password" required value={password} onChange={(e)=>setPassword(e.target.value)} className="w-full py-2.5 bg-transparent outline-none text-sm" autoComplete="current-password"/></div></label>
            <button disabled={busy} type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-sm flex items-center justify-center gap-2 disabled:opacity-50"><LogIn size={16}/> Entrar</button>
            <button disabled={busy} type="button" onClick={() => void recover()} className="w-full text-xs text-sky-300 hover:text-sky-200">Esqueci minha senha</button>
          </form>
        )}
        {message && <p className="mt-4 text-xs rounded-lg bg-slate-950 border border-slate-800 p-2.5 text-slate-300">{message}</p>}
        <p className="mt-5 text-[10px] text-slate-500 leading-relaxed">O app continua salvando localmente. A nuvem adiciona sincronização, recuperação e atestação de servidor.</p>
      </div>
    </div>
  );
};
