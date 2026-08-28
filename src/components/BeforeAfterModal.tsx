import React, { useState, useRef } from 'react';
import { X, Download, ImagePlus, SplitSquareVertical } from 'lucide-react';
import { ProjectWorkspace } from '../types';
import { validateImageFile } from '../utils/fileSecurity';

interface BeforeAfterModalProps {
  project: ProjectWorkspace;
  onClose: () => void;
}

export const BeforeAfterModal: React.FC<BeforeAfterModalProps> = ({ project, onClose }) => {
  const [beforeImg, setBeforeImg] = useState<string>('');
  const [afterImg, setAfterImg] = useState<string>('');
  const [serviceDesc, setServiceDesc] = useState('');
  const [techName, setTechName] = useState('');
  const [sliderPos, setSliderPos] = useState(50);
  const [generating, setGenerating] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const beforeInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>, target: 'before' | 'after') {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    try {
      await validateImageFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          if (target === 'before') setBeforeImg(reader.result);
          else setAfterImg(reader.result);
        }
      };
      reader.onerror = () => setUploadError('Não foi possível ler a imagem.');
      reader.readAsDataURL(file);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Imagem rejeitada por validação de segurança.');
    }
  }

  function generateCombinedPhoto() {
    if (!beforeImg || !afterImg) return;
    setGenerating(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgA = new Image();
    const imgB = new Image();
    imgA.crossOrigin = 'anonymous';
    imgB.crossOrigin = 'anonymous';

    imgA.onload = () => {
      imgB.onload = () => {
        const width = 1200;
        const height = 800;
        canvas.width = width;
        canvas.height = height;

        // Metade Esquerda: ANTES
        ctx.drawImage(imgA, 0, 0, width / 2, height - 120);
        // Metade Direita: DEPOIS
        ctx.drawImage(imgB, width / 2, 0, width / 2, height - 120);

        // Divisória central
        ctx.fillStyle = '#ffffff';
        ctx.fillRect((width / 2) - 2, 0, 4, height - 120);

        // Selos "ANTES" e "DEPOIS"
        ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
        ctx.fillRect(20, 20, 140, 40);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px Arial';
        ctx.fillText('ANTES', 50, 48);

        ctx.fillStyle = 'rgba(16, 185, 129, 0.9)';
        ctx.fillRect((width / 2) + 20, 20, 150, 40);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('DEPOIS', (width / 2) + 50, 48);

        // Rodapé de Evidência Técnico
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, height - 120, width, 120);

        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, height - 120, width, 4);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px Arial';
        ctx.fillText(`PROVA CAMPO • COMPARATIVO: ${project.name}`, 30, height - 75);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '16px Arial';
        ctx.fillText(`Serviço: ${serviceDesc} • Responsável: ${techName}`, 30, height - 42);

        ctx.fillStyle = '#10b981';
        ctx.font = 'bold 14px Arial';
        ctx.fillText(`PROVA CAMPO • ${new Date().toLocaleDateString('pt-BR')} • COMPARATIVO VISUAL`, 30, height - 16);

        // Download
        const link = document.createElement('a');
        link.download = `antes-depois-${project.code}.jpg`;
        link.href = canvas.toDataURL('image/jpeg', 0.95);
        link.click();
        setGenerating(false);
      };
      imgB.src = afterImg;
    };
    imgA.src = beforeImg;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col text-slate-100">
        
        {/* Cabeçalho */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <SplitSquareVertical size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">MODO ANTES & DEPOIS</h2>
              <p className="text-[11px] text-slate-400">Comparativo visual; os arquivos originais permanecem separados</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-4 sm:p-6 space-y-5">
          
          {/* Visualizador Comparativo Split */}
          <div className="relative aspect-[16/9] max-h-[45vh] bg-black rounded-xl overflow-hidden border border-slate-800 select-none shadow-xl">
            {/* Foto Depois (fundo total) */}
            {afterImg ? (
              <img src={afterImg} alt="Depois" className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm">Selecione a foto do depois</div>
            )}
            <span className="absolute top-3 right-3 z-10 bg-emerald-600/90 text-white font-bold text-xs px-2.5 py-1 rounded shadow">
              DEPOIS
            </span>

            {/* Foto Antes (cortada pelo slider) */}
            <div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${sliderPos}%` }}>
              {beforeImg ? (
                <img src={beforeImg} alt="Antes" className="absolute inset-0 w-full h-full object-cover max-w-none" style={{ width: '100%', minWidth: '100%' }} />
              ) : (
                <div className="absolute inset-0 bg-slate-900 flex items-center justify-center text-slate-500 text-sm">Selecione a foto do antes</div>
              )}
              <span className="absolute top-3 left-3 z-10 bg-red-600/90 text-white font-bold text-xs px-2.5 py-1 rounded shadow">ANTES</span>
            </div>

            {/* Linha Divisória Interativa */}
            <div 
              className="absolute top-0 bottom-0 w-1 bg-white shadow-2xl z-20"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-white text-slate-900 flex items-center justify-center font-bold text-[10px] shadow-lg">
                ⇄
              </div>
            </div>

            {/* Slider de Controle */}
            <input 
              type="range"
              min={0}
              max={100}
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              className="absolute inset-x-0 bottom-3 mx-auto w-3/4 z-30 opacity-60 hover:opacity-100 transition-opacity"
            />
          </div>

          {uploadError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {uploadError}
            </div>
          )}

          {/* Botões de Trocar Fotos */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => beforeInputRef.current?.click()}
              className="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-bold transition-all"
            >
              <ImagePlus size={16} />
              <span>Trocar Foto do "Antes"</span>
            </button>

            <button
              onClick={() => afterInputRef.current?.click()}
              className="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-bold transition-all"
            >
              <ImagePlus size={16} />
              <span>Trocar Foto do "Depois"</span>
            </button>
          </div>

          {/* Inputs de Formulário do Comparativo */}
          <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                Descrição do Serviço Executado
              </label>
              <input
                type="text"
                value={serviceDesc}
                onChange={(e) => setServiceDesc(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                Técnico / Responsável pela Entrega
              </label>
              <input
                type="text"
                value={techName}
                onChange={(e) => setTechName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Botão de Exportar a Imagem Combinada */}
          <button
            onClick={generateCombinedPhoto}
            disabled={generating || !beforeImg || !afterImg}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm shadow-xl transition-all active:scale-95 disabled:opacity-50"
          >
            <Download size={18} />
            <span>{generating ? 'Processando imagem...' : 'Gerar Imagem Combinada com Carimbo Duplo'}</span>
          </button>

        </div>

        {/* Inputs ocultos */}
        <input ref={beforeInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleUpload(e, 'before')} className="hidden" />
        <input ref={afterInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleUpload(e, 'after')} className="hidden" />
        <canvas ref={canvasRef} className="hidden" />

      </div>
    </div>
  );
};
