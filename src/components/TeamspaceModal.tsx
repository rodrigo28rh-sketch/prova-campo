import React, { useState } from 'react';
import { X, Users, FolderKanban, Check, HardDrive, Cloud, Plus, Save } from 'lucide-react';
import { ProjectWorkspace } from '../types';

interface TeamspaceModalProps {
  projects: ProjectWorkspace[];
  currentProject: ProjectWorkspace;
  onSelectProject: (proj: ProjectWorkspace) => void;
  onCreateProject: (project: { name: string; code: string; client: string; address: string }) => void;
  cloudConnected: boolean;
  onClose: () => void;
}

export const TeamspaceModal: React.FC<TeamspaceModalProps> = ({
  projects,
  currentProject,
  onSelectProject,
  onCreateProject,
  cloudConnected,
  onClose,
}) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [client, setClient] = useState('');
  const [address, setAddress] = useState('');

  function submitProject(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    onCreateProject({ name, code, client, address });
    setName('');
    setCode('');
    setClient('');
    setAddress('');
    setCreating(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col text-slate-100">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <FolderKanban size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">PROJETOS DE CAMPO</h2>
              <p className="text-[11px] text-slate-400">Offline no dispositivo + sincronização segura quando autenticado</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-800" aria-label="Fechar projetos">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Projeto ativo</span>
            <span className="flex items-center gap-1 text-[11px] text-sky-300 font-medium">
              {cloudConnected ? <Cloud size={14} /> : <HardDrive size={14} />} {cloudConnected ? 'Nuvem + Offline' : 'Modo offline'}
            </span>
          </div>

          <div className="space-y-2.5">
            {projects.map((proj) => {
              const isSelected = currentProject.id === proj.id;
              return (
                <button
                  key={proj.id}
                  onClick={() => { onSelectProject(proj); onClose(); }}
                  className={`w-full p-4 rounded-xl border text-left transition-all flex items-start justify-between gap-3 ${
                    isSelected ? 'border-amber-500 bg-amber-500/10 shadow-md' : 'border-slate-800 bg-slate-950/60 hover:bg-slate-800/40 text-slate-300'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-amber-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">{proj.code}</span>
                      <h4 className="text-sm font-bold text-white truncate">{proj.name}</h4>
                    </div>
                    <p className="text-xs text-slate-400 truncate">Cliente: {proj.client || 'Não informado'}</p>
                    <p className="text-[11px] text-slate-500 truncate">📍 {proj.address || 'Endereço não informado'}</p>
                    <div className="flex items-center gap-3 pt-1 text-[10px] text-slate-400">
                      <span className="flex items-center gap-1"><Users size={12} className="text-sky-400" />{proj.memberCount || 1} operador local</span>
                      <span>• {proj.totalEvidences || 0} evidências</span>
                    </div>
                  </div>
                  {isSelected && <div className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 mt-1"><Check size={14} /></div>}
                </button>
              );
            })}
          </div>

          {!creating ? (
            <button
              onClick={() => setCreating(true)}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-slate-700 hover:border-amber-400 text-slate-400 hover:text-white text-xs font-bold transition-all"
            >
              <Plus size={16} /> Criar nova obra / projeto
            </button>
          ) : (
            <form onSubmit={submitProject} className="rounded-xl border border-slate-700 bg-slate-950/70 p-4 space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-[10px] uppercase font-bold text-slate-400">Nome *
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={160} autoFocus className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" placeholder="Ex.: UBS Itirapuã" />
                </label>
                <label className="text-[10px] uppercase font-bold text-slate-400">Código
                  <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={60} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" placeholder="Ex.: CT-039-2026" />
                </label>
                <label className="text-[10px] uppercase font-bold text-slate-400">Cliente
                  <input value={client} onChange={(e) => setClient(e.target.value)} maxLength={160} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" placeholder="Prefeitura / empresa" />
                </label>
                <label className="text-[10px] uppercase font-bold text-slate-400">Endereço
                  <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={240} className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" placeholder="Local da obra" />
                </label>
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setCreating(false)} className="px-3 py-2 rounded-lg bg-slate-800 text-xs font-bold">Cancelar</button>
                <button type="submit" disabled={!name.trim()} className="px-3 py-2 rounded-lg bg-amber-500 disabled:opacity-40 text-slate-950 text-xs font-bold flex items-center gap-1"><Save size={14} /> Salvar projeto</button>
              </div>
            </form>
          )}

          <p className="text-[10px] text-slate-500 leading-relaxed">Sincronização em nuvem ficará habilitada somente quando um backend Supabase próprio do Prova Campo estiver configurado e validado.</p>
        </div>
      </div>
    </div>
  );
};
