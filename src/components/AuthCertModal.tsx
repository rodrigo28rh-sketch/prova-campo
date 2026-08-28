import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Printer, CheckCircle2, AlertTriangle, Loader2, Lock, Image as ImageIcon } from 'lucide-react';
import { CapturedEvidence } from '../types';
import { verifyEvidenceIntegrity, type IntegrityVerificationResult } from '../utils/integrity';

interface AuthCertModalProps {
  evidence: CapturedEvidence;
  onClose: () => void;
}

export const AuthCertModal: React.FC<AuthCertModalProps> = ({ evidence, onClose }) => {
  const [verification, setVerification] = useState<IntegrityVerificationResult | null>(null);
  const [checking, setChecking] = useState(true);
  const source = evidence.captureSource === 'camera'
    ? 'Captura de campo pela camera'
    : evidence.captureSource === 'imported'
      ? 'Imagem importada da galeria'
      : 'Registro legado / demonstracao';

  useEffect(() => {
    let active = true;
    setChecking(true);
    setVerification(null);

    verifyEvidenceIntegrity(evidence)
      .then((result) => {
        if (active) setVerification(result);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setVerification({
          supported: true,
          originalMatches: false,
          manifestMatches: false,
          stampedMatches: false,
          allMatch: false,
          details: error instanceof Error ? error.message : 'Falha ao recalcular a cadeia de integridade.',
        });
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [evidence]);

  const verified = Boolean(verification?.supported && verification.allMatch);
  const unsupported = Boolean(verification && !verification.supported);
  const failed = Boolean(verification?.supported && !verification.allMatch);

  const statusClass = checking
    ? 'bg-slate-50 border-slate-200'
    : verified
      ? 'bg-emerald-50 border-emerald-200'
      : unsupported
        ? 'bg-amber-50 border-amber-200'
        : 'bg-rose-50 border-rose-200';

  const StatusIcon = checking ? Loader2 : verified ? CheckCircle2 : AlertTriangle;
  const iconClass = checking
    ? 'text-slate-600 animate-spin'
    : verified
      ? 'text-emerald-700'
      : unsupported
        ? 'text-amber-700'
        : 'text-rose-700';

  const statusTitle = checking
    ? 'RECALCULANDO A CADEIA SHA-256'
    : verified
      ? 'INTEGRIDADE LOCAL VERIFICADA AGORA'
      : unsupported
        ? 'REGISTRO LEGADO SEM CADEIA MODERNA COMPLETA'
        : 'DIVERGENCIA DE INTEGRIDADE DETECTADA';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col text-slate-100">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">RELATORIO DE INTEGRIDADE DO REGISTRO</h2>
              <p className="text-[11px] text-slate-400">Recalculo local por SHA-256 - Prova Campo V3</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-800">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-white text-slate-900 p-6 rounded-xl border border-slate-300 shadow-md space-y-4 font-sans text-xs">
            <div className="border-b-2 border-slate-900 pb-3 flex items-center justify-between">
              <div>
                <span className="bg-emerald-600 text-white font-extrabold text-[10px] px-2 py-0.5 rounded">PROVA CAMPO - INTEGRIDADE LOCAL</span>
                <h3 className="text-base font-black text-slate-950 uppercase mt-1">Registro fotografico e manifesto de evidencia</h3>
              </div>
              <ImageIcon size={34} className="text-slate-700" />
            </div>

            <div className={`p-3 rounded-lg border flex items-start gap-2.5 ${statusClass}`}>
              <StatusIcon size={20} className={iconClass} />
              <div className="text-[11px] flex-1">
                <span className="font-bold">{statusTitle}</span>
                <p className="text-[10px] mt-0.5">
                  {checking
                    ? 'O aplicativo esta relendo as imagens armazenadas e reconstruindo o manifesto para comparar os hashes.'
                    : verified
                      ? 'Imagem original, manifesto e imagem carimbada correspondem aos hashes registrados neste dispositivo.'
                      : unsupported
                        ? verification?.details
                        : verification?.details || 'Um ou mais componentes nao correspondem aos hashes armazenados. Trate este registro como alterado ou corrompido ate revisao.'}
                </p>
                {!checking && verification?.supported && (
                  <div className="grid grid-cols-3 gap-1.5 mt-2">
                    <VerificationChip label="Original" ok={verification.originalMatches} />
                    <VerificationChip label="Manifesto" ok={verification.manifestMatches} />
                    <VerificationChip label="Carimbada" ok={verification.stampedMatches} />
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[11px]">
              <div><span className="block text-[9px] font-bold text-slate-500 uppercase">Projeto</span><span className="font-bold">{evidence.project}</span><p className="text-slate-600 text-[10px]">{evidence.address || 'Endereco nao informado'}</p></div>
              <div><span className="block text-[9px] font-bold text-slate-500 uppercase">Data/hora do dispositivo</span><span className="font-mono font-bold">{evidence.dateFormatted} as {evidence.timeFormatted}</span><p className="text-slate-600 text-[10px]">Fonte: dispositivo</p></div>
              <div><span className="block text-[9px] font-bold text-slate-500 uppercase">GPS</span><span className="font-mono font-bold">{evidence.gpsVerified ? evidence.coordinates.formattedDec : 'Nao associado'}</span><p className="text-slate-600 text-[10px]">{evidence.gpsVerified ? `Precisao +/-${evidence.coordinates.accuracy}m` : 'Sem posicao validada para este registro'}</p></div>
              <div><span className="block text-[9px] font-bold text-slate-500 uppercase">Origem</span><span className="font-bold">{source}</span><p className="text-slate-600 text-[10px]">Operador: {evidence.operatorName}</p></div>
            </div>

            <HashBox label="SHA-256 DA IMAGEM ORIGINAL" value={evidence.originalHashSha256 || 'Nao disponivel em registro legado'} />
            <HashBox label="SHA-256 DO MANIFESTO" value={evidence.manifestHashSha256 || evidence.hashSha256} />
            <HashBox label="SHA-256 DA IMAGEM CARIMBADA" value={evidence.stampedHashSha256 || 'Nao disponivel em registro legado'} />
            {evidence.integrityVersion === '3' && (
              <HashBox label="ELO ANTERIOR DA CADEIA LOCAL" value={evidence.previousManifestHashSha256 || 'PRIMEIRO REGISTRO DA CADEIA'} />
            )}

            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-[10px] text-amber-900">
              Assinatura/timestamp de servidor: <strong>{evidence.serverAttestation?.status === 'verified' ? 'VERIFICADO' : 'PENDENTE'}</strong>.
              O SHA-256 e o encadeamento V3 detectam alteracoes locais, mas a garantia contra recalculo por quem controla o dispositivo depende da futura atestacao externa.
            </div>

            <p className="text-[9px] text-slate-500 leading-relaxed border-t border-slate-200 pt-3">
              A verificacao acima recalcula os hashes usando os dados armazenados localmente no dispositivo. Esta versao nao declara conformidade REP-P/Portaria 671, assinatura digital ICP-Brasil, timestamp de autoridade externa ou imutabilidade em servidor.
            </p>
          </div>

          <div className="flex items-center justify-end">
            <button onClick={() => window.print()} disabled={checking || failed} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-xs shadow-md transition-all active:scale-95">
              <Printer size={15} />
              <span>Imprimir Relatorio de Integridade</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

function VerificationChip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className={`rounded px-2 py-1 text-center font-bold text-[9px] border ${ok ? 'bg-emerald-100 border-emerald-200 text-emerald-800' : 'bg-rose-100 border-rose-200 text-rose-800'}`}>
      {label}: {ok ? 'OK' : 'FALHA'}
    </div>
  );
}

function HashBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 bg-slate-100 rounded-lg border border-slate-300 font-mono text-[10px]">
      <span className="block font-bold text-slate-700 uppercase mb-1 flex items-center gap-1"><Lock size={12} />{label}</span>
      <p className="break-all text-slate-900 bg-white p-1.5 rounded border border-slate-200">{value}</p>
    </div>
  );
}
