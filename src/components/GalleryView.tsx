import React, { useState } from 'react';
import { 
  Camera, Search, MapPin, Download, Share2, 
  ShieldCheck, Trash2, X
} from 'lucide-react';
import { CapturedEvidence, IndustryNiche } from '../types';
import { NICHE_CONFIGS } from '../data/mockData';

interface GalleryViewProps {
  evidences: CapturedEvidence[];
  onGoToCamera: () => void;
  onDeleteEvidence: (id: string) => void;
  onOpenCertModal: (evidence: CapturedEvidence) => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  evidences,
  onGoToCamera,
  onDeleteEvidence,
  onOpenCertModal,
}) => {
  const [selectedNicheFilter, setSelectedNicheFilter] = useState<IndustryNiche | 'todos'>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvidence, setSelectedEvidence] = useState<CapturedEvidence | null>(null);

  // Filtragem
  const filteredList = evidences.filter((item) => {
    const matchesNiche = selectedNicheFilter === 'todos' || item.niche === selectedNicheFilter;
    const matchesSearch = 
      item.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.note.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.project.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.operatorName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesNiche && matchesSearch;
  });

  function downloadPhoto(evidence: CapturedEvidence) {
    const link = document.createElement('a');
    link.href = evidence.url;
    link.download = `prova-campo-${evidence.niche}-${evidence.id}.jpg`;
    link.click();
  }

  async function sharePhoto(evidence: CapturedEvidence) {
    try {
      const response = await fetch(evidence.url);
      const blob = await response.blob();
      const file = new File([blob], `prova-campo-${evidence.id}.jpg`, { type: 'image/jpeg' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `Registro Fotográfico Prova Campo - ${evidence.project}`,
          text: `${evidence.address} • Registrado em ${evidence.dateFormatted} às ${evidence.timeFormatted}`,
          files: [file],
        });
      } else {
        downloadPhoto(evidence);
      }
    } catch {
      downloadPhoto(evidence);
    }
  }

  return (
    <div className="flex-1 bg-slate-950 text-slate-100 overflow-y-auto p-3 sm:p-6 min-h-0">
      <div className="max-w-6xl mx-auto space-y-5">
        
        {/* CABEÇALHO DA GALERIA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              Registros e Evidências ({filteredList.length})
            </h1>
            <p className="text-xs text-slate-400">
              Fotos com origem identificada, GPS do dispositivo e integridade SHA-256 local
            </p>
          </div>

          <button
            onClick={onGoToCamera}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition-all active:scale-95 shrink-0 self-start sm:self-auto"
          >
            <Camera size={16} />
            <span>Nova Captura</span>
          </button>
        </div>

        {/* BARRA DE BUSCA E FILTROS DE NICHO */}
        <div className="space-y-2.5">
          {/* Campo de Busca */}
          <div className="relative">
            <Search size={16} className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por endereço, projeto, observação ou responsável..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-900 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-amber-400 shadow-inner"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filtros em Pílulas */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              onClick={() => setSelectedNicheFilter('todos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                selectedNicheFilter === 'todos'
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-400'
              }`}
            >
              Todos os Nichos ({evidences.length})
            </button>

            {(Object.keys(NICHE_CONFIGS) as IndustryNiche[]).map((key) => {
              const cfg = NICHE_CONFIGS[key];
              const count = evidences.filter((i) => i.niche === key).length;
              const isSelected = selectedNicheFilter === key;

              return (
                <button
                  key={key}
                  onClick={() => setSelectedNicheFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'text-white shadow-md'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-400'
                  }`}
                  style={isSelected ? { backgroundColor: cfg.badgeColor } : {}}
                >
                  <span>{cfg.label.split(' ')[0]}</span>
                  <span className="text-[10px] opacity-80 font-mono">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* GRADE DE FOTOS */}
        {filteredList.length === 0 ? (
          <div className="text-center py-16 bg-slate-900/40 rounded-2xl border border-dashed border-slate-800 max-w-md mx-auto">
            <div className="w-14 h-14 mx-auto rounded-full bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
              <Camera size={26} />
            </div>
            <h3 className="text-base font-bold text-white">Nenhum registro encontrado</h3>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              Capture fotos com a câmera ou ajuste os filtros acima.
            </p>
            <button
              onClick={onGoToCamera}
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
            >
              Abrir Câmera e Capturar
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredList.map((item) => {
              const cfg = NICHE_CONFIGS[item.niche];
              const statusVal = item.nicheMetadata.inspectionStatus || 
                                item.nicheMetadata.workStage || 
                                item.nicheMetadata.clockType || 
                                item.nicheMetadata.serviceStage || 
                                'Concluído';

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedEvidence(item)}
                  className="group bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden hover:border-slate-700 transition-all cursor-pointer shadow-md hover:shadow-xl flex flex-col"
                >
                  {/* Foto com Thumbnail e Carimbo */}
                  <div className="relative aspect-[4/3] bg-black overflow-hidden">
                    <img 
                      src={item.url} 
                      alt={item.note || 'Evidência de campo'} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />

                    {/* Tag de Nicho no Topo */}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span 
                        className="px-2 py-0.5 rounded text-[10px] font-extrabold text-white uppercase shadow-md"
                        style={{ backgroundColor: cfg.badgeColor }}
                      >
                        {cfg.label.split(' ')[0]}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-950/80 backdrop-blur-md text-white">
                        {statusVal}
                      </span>
                    </div>

                    {/* Selo Antifraude */}
                    <div className="absolute top-2.5 right-2.5 bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 text-[9px] font-mono px-2 py-0.5 rounded-full flex items-center gap-1 backdrop-blur-md">
                      <ShieldCheck size={11} />
                      <span>{item.integrityStatus === 'local-sha256' ? 'SHA-256' : 'LEGADO'}</span>
                    </div>

                    {/* Barra de Data/Hora no Rodapé da Imagem */}
                    <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-2.5 pt-6 text-white flex items-end justify-between">
                      <div>
                        <p className="text-xs font-bold font-mono text-amber-400">{item.timeFormatted}</p>
                        <p className="text-[10px] text-slate-300 uppercase">{item.dateFormatted}</p>
                      </div>
                      <span className="text-[9px] font-mono text-slate-400">{item.gpsVerified ? `${item.coordinates.altitude ?? "n/d"}m Alt` : "GPS n/d"}</span>
                    </div>
                  </div>

                  {/* Informações Textuais do Card */}
                  <div className="p-3 flex-1 flex flex-col justify-between space-y-2 text-xs">
                    <div>
                      <p className="font-bold text-white truncate">{item.project}</p>
                      <p className="text-slate-400 text-[11px] truncate flex items-center gap-1 mt-0.5">
                        <MapPin size={12} className="text-red-400 shrink-0" />
                        <span className="truncate">{item.address}</span>
                      </p>
                      <p className="text-slate-300 text-[11px] italic mt-1 line-clamp-2">
                        "{item.note || 'Registro de campo verificado.'}"
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                      <span>{item.captureSource === 'imported' ? 'IMPORTADA' : item.captureSource === 'camera' ? 'CAPTURA' : 'LEGADO'} • RESP: {item.operatorName.split(' ')[0]}</span>
                      <span className="text-amber-500 hover:underline">Ver Integridade →</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* MODAL DE DETALHES EM TELA CHEIA DA EVIDÊNCIA */}
        {selectedEvidence && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm animate-in fade-in duration-150">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">
              
              {/* Topo do Modal */}
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span 
                    className="px-2.5 py-0.5 rounded text-xs font-bold text-white uppercase"
                    style={{ backgroundColor: NICHE_CONFIGS[selectedEvidence.niche].badgeColor }}
                  >
                    {NICHE_CONFIGS[selectedEvidence.niche].label}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">ID: {selectedEvidence.id}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenCertModal(selectedEvidence)}
                    className="flex items-center gap-1 text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-lg hover:bg-emerald-500/20"
                  >
                    <ShieldCheck size={14} />
                    <span>Integridade SHA-256</span>
                  </button>
                  <button
                    onClick={() => setSelectedEvidence(null)}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-800"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Corpo do Modal: Imagem Grande + Dados */}
              <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
                
                {/* Imagem Ampliada */}
                <div className="md:col-span-7 bg-black rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center shadow-lg">
                  <img 
                    src={selectedEvidence.url} 
                    alt={selectedEvidence.note} 
                    className="max-h-[60vh] w-full object-contain"
                  />
                </div>

                {/* Painel de Metadados e Ações */}
                <div className="md:col-span-5 flex flex-col justify-between space-y-4 text-xs">
                  <div className="space-y-3">
                    <div>
                      <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block mb-1">
                        Projeto e Local
                      </span>
                      <h3 className="text-base font-bold text-white">{selectedEvidence.project}</h3>
                      <p className="text-slate-300 mt-1 flex items-start gap-1.5">
                        <MapPin size={14} className="text-red-400 shrink-0 mt-0.5" />
                        <span>{selectedEvidence.address}</span>
                      </p>
                    </div>

                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1 font-mono text-[11px]">
                      <div className="flex justify-between text-slate-300">
                        <span>Horário do dispositivo:</span>
                        <span className="text-white font-bold">{selectedEvidence.timeFormatted}</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>Data de Campo:</span>
                        <span className="text-white">{selectedEvidence.dateFormatted}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>GPS Decimal:</span>
                        <span className="text-amber-400">{selectedEvidence.gpsVerified ? selectedEvidence.coordinates.formattedDec : "Não associado"}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Altitude / Azimute:</span>
                        <span>{selectedEvidence.gpsVerified ? `${selectedEvidence.coordinates.altitude ?? "n/d"}m • ${selectedEvidence.coordinates.heading ?? "n/d"}°` : "Não disponível"}</span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                        Observação Técnica Gravada:
                      </span>
                      <p className="text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800 italic">
                        "{selectedEvidence.note || 'Sem observações adicionais.'}"
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                        Hash SHA-256 do Manifesto:
                      </span>
                      <p className="font-mono text-[10px] text-slate-400 break-all bg-slate-950 p-2 rounded-lg border border-slate-800">
                        {selectedEvidence.manifestHashSha256 || selectedEvidence.hashSha256}
                      </p>
                    </div>
                  </div>

                  {/* Botões de Ação */}
                  <div className="pt-4 border-t border-slate-800 flex items-center gap-2">
                    <button
                      onClick={() => sharePhoto(selectedEvidence)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold transition-all"
                    >
                      <Share2 size={15} />
                      <span>Compartilhar</span>
                    </button>

                    <button
                      onClick={() => downloadPhoto(selectedEvidence)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-all"
                    >
                      <Download size={15} />
                      <span>Baixar JPEG</span>
                    </button>

                    <button
                      onClick={() => {
                        onDeleteEvidence(selectedEvidence.id);
                        setSelectedEvidence(null);
                      }}
                      className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30"
                      title="Arquivar Evidência"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                </div>

              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
};
