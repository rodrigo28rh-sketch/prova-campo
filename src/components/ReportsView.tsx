import React, { useState, useRef } from 'react';
import { 
  FileText, Download, Printer, Table, Globe, 
  ShieldCheck, PenTool, RotateCcw
} from 'lucide-react';
import { CapturedEvidence, ProjectWorkspace } from '../types';
import { NICHE_CONFIGS } from '../data/mockData';
import { generatePdfReport, exportEvidencesToCsv, exportEvidencesToGeoJson } from '../utils/exportHelpers';

interface ReportsViewProps {
  project: ProjectWorkspace;
  evidences: CapturedEvidence[];
  onGoToCamera: () => void;
}

type ReportType = 'rdo' | 'laudo' | 'ponto' | 'entregas' | 'completo';

export const ReportsView: React.FC<ReportsViewProps> = ({
  project,
  evidences,
  onGoToCamera,
}) => {
  const [selectedReportType, setSelectedReportType] = useState<ReportType>('rdo');
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const signatureCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Filtrar evidências adequadas ao tipo de relatório ou exibir todas
  const filteredEvidences = evidences.filter((item) => {
    if (selectedReportType === 'rdo') return item.niche === 'obra' || item.niche === 'tecnico';
    if (selectedReportType === 'laudo') return item.niche === 'vistoria' || item.niche === 'obra';
    if (selectedReportType === 'ponto') return item.niche === 'ponto';
    if (selectedReportType === 'entregas') return item.niche === 'entrega';
    return true; // completo
  });

  const activeEvidences = filteredEvidences.length > 0 ? filteredEvidences : evidences;

  // Estatísticas
  const totalItems = activeEvidences.length;
  const ressalvaCount = activeEvidences.filter(i => 
    i.nicheMetadata.inspectionStatus?.includes('RESSALVA') || 
    i.nicheMetadata.inspectionStatus?.includes('NÃO CONFORME')
  ).length;
  const conformesCount = totalItems - ressalvaCount;

  // Lógica do Canvas de Assinatura
  function startDrawing(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    setIsDrawing(true);
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function draw(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    if (!isDrawing) return;
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function stopDrawing() {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = signatureCanvasRef.current;
    if (canvas) {
      setSignatureData(canvas.toDataURL());
    }
  }

  function clearSignature() {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setSignatureData(null);
    }
  }

  return (
    <div className="flex-1 bg-slate-950 text-slate-100 overflow-y-auto p-3 sm:p-6 min-h-0">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* BANNER PRINCIPAL DA CENTRAL DE RELATÓRIOS */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/40 p-5 rounded-2xl border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-slate-950 uppercase tracking-wider">
                MÓDULO DE ENGENHARIA & LAUDOS
              </span>
              <span className="text-xs text-slate-400">Timemark Pro Suite</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Central de Relatórios e Evidências Técnicas
            </h1>
            <p className="text-xs text-slate-300 mt-1 max-w-xl">
              Emita RDOs, relatórios fotográficos, registros de presença, comprovantes de entrega, CSV e arquivos GIS com identificação de origem e hashes SHA-256.
            </p>
          </div>

          {/* Botões de Ação Global de Exportação */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void generatePdfReport(project, activeEvidences, selectedReportType, undefined, signatureData)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition-all active:scale-95"
            >
              <Download size={16} />
              <span>Gerar PDF Técnico</span>
            </button>

            <button
              onClick={() => void exportEvidencesToCsv(project, activeEvidences)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition-all active:scale-95"
              title="Exportar Planilha Excel / CSV"
            >
              <Table size={15} className="text-emerald-400" />
              <span>Excel (.CSV)</span>
            </button>

            <button
              onClick={() => void exportEvidencesToGeoJson(project, activeEvidences)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition-all active:scale-95"
              title="Exportar para Google Earth"
            >
              <Globe size={15} className="text-sky-400" />
              <span>Google Earth</span>
            </button>

            <button
              onClick={() => window.print()}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-all"
              title="Imprimir Laudo"
            >
              <Printer size={16} />
            </button>
          </div>
        </div>

        {/* SELETOR DE MODELOS DE RELATÓRIO ESPECÍFICOS POR ÁREA */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { id: 'rdo', label: 'Diário de Obra (RDO)', desc: 'Construção Civil', color: '#f59e0b' },
            { id: 'laudo', label: 'Laudo de Vistoria', desc: 'Perícia e Sinistro', color: '#3b82f6' },
            { id: 'ponto', label: 'Presença em Campo', desc: 'Registro operacional', color: '#10b981' },
            { id: 'entregas', label: 'Romaneio Entrega', desc: 'Comprovantes POD', color: '#8b5cf6' },
            { id: 'completo', label: 'Dossiê Completo', desc: 'Todas as Áreas', color: '#06b6d4' },
          ].map((item) => {
            const isSelected = selectedReportType === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSelectedReportType(item.id as ReportType)}
                className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden ${
                  isSelected
                    ? 'border-amber-500 bg-amber-500/10 shadow-md'
                    : 'border-slate-800 bg-slate-900/60 hover:bg-slate-850 text-slate-400'
                }`}
              >
                <div 
                  className="w-2 h-full absolute left-0 top-0 bottom-0"
                  style={{ backgroundColor: item.color }}
                />
                <div className="pl-1">
                  <p className="text-xs font-bold text-white truncate">{item.label}</p>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* PRÉ-VISUALIZAÇÃO DO DOCUMENTO TÉCNICO FORMATO A4 EXECUTIVO */}
        <div className="bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-300 p-6 sm:p-10 font-sans print:p-0 print:border-none print:shadow-none">
          
          {/* CABEÇALHO DO LAUDO TIMBRADO */}
          <div className="border-b-2 border-slate-900 pb-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="bg-amber-500 text-slate-950 font-black text-xs px-2 py-0.5 rounded">
                  PROVA CAMPO • SHA-256
                </span>
                <span className="text-xs font-mono text-slate-500">ID: {project.code}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-950 uppercase tracking-tight">
                {selectedReportType === 'rdo' && 'RDO - Relatório Diário de Obra e Registro Fotográfico'}
                {selectedReportType === 'laudo' && 'Laudo Técnico Pericial de Vistoria Fotográfica'}
                {selectedReportType === 'ponto' && 'Espelho de Ponto Eletrônico e Presença em Campo'}
                {selectedReportType === 'entregas' && 'Comprovante Fotográfico de Entregas e Carga'}
                {selectedReportType === 'completo' && 'Dossiê Técnico Consolidado de Evidências Georreferenciadas'}
              </h2>
              <p className="text-xs text-slate-600 font-medium mt-0.5">
                Emissão local • origem da imagem • hashes SHA-256 • GPS quando validado
              </p>
            </div>

            <div className="text-right shrink-0">
              <div className="inline-block bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg text-right">
                <p className="text-[10px] uppercase font-bold text-slate-500">Data de Emissão</p>
                <p className="text-xs font-bold text-slate-900 font-mono">
                  {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}
                </p>
              </div>
            </div>
          </div>

          {/* FICHA TÉCNICA DO PROJETO */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 mb-6 text-xs">
            <div>
              <span className="block text-[10px] font-bold text-slate-500 uppercase">Projeto / Obra</span>
              <span className="font-bold text-slate-900 text-sm truncate block">{project.name}</span>
              <span className="text-[11px] text-slate-600 font-mono">Cód: {project.code}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold text-slate-500 uppercase">Cliente / Contratante</span>
              <span className="font-bold text-slate-900 text-sm truncate block">{project.client}</span>
              <span className="text-[11px] text-slate-600">Corporativo</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold text-slate-500 uppercase">Responsável Técnico</span>
              <span className="font-bold text-slate-900 text-sm truncate block">{project.leadEngineer}</span>
              <span className="text-[11px] text-slate-600">Responsável informado</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold text-slate-500 uppercase">Localização Base</span>
              <span className="font-bold text-slate-900 text-xs truncate block">{project.address}</span>
              <span className="text-[11px] text-emerald-600 font-bold">● Dados do projeto</span>
            </div>
          </div>

          {/* QUADRO DE RESUMO ESTATÍSTICO */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 text-center">
              <span className="text-[10px] font-bold uppercase text-slate-500">Total de Evidências</span>
              <p className="text-2xl font-black text-slate-900">{totalItems}</p>
            </div>
            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-center">
              <span className="text-[10px] font-bold uppercase text-emerald-700">Itens Conformes / OK</span>
              <p className="text-2xl font-black text-emerald-800">{conformesCount}</p>
            </div>
            <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-center">
              <span className="text-[10px] font-bold uppercase text-amber-700">Ressalvas / Avarias</span>
              <p className="text-2xl font-black text-amber-800">{ressalvaCount}</p>
            </div>
          </div>

          {/* LISTA DE FOTOS GEORREFERENCIADAS E FICHAS TÉCNICAS */}
          <div className="space-y-6 mb-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FileText size={16} className="text-amber-500" />
                Registros Fotográficos Oficiais de Campo ({activeEvidences.length})
              </h3>
              <span className="text-[11px] text-slate-500">Ordenados cronologicamente</span>
            </div>

            {activeEvidences.length === 0 ? (
              <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                <p className="text-sm text-slate-600 font-semibold">Nenhuma foto registrada com este filtro ainda.</p>
                <button
                  onClick={onGoToCamera}
                  className="mt-3 px-4 py-1.5 bg-amber-500 text-slate-950 font-bold text-xs rounded-lg"
                >
                  Abrir Câmera e Capturar
                </button>
              </div>
            ) : (
              activeEvidences.map((evidence, index) => {
                const cfg = NICHE_CONFIGS[evidence.niche];
                const statusStr = evidence.nicheMetadata.inspectionStatus || 
                                  evidence.nicheMetadata.workStage || 
                                  evidence.nicheMetadata.clockType || 
                                  evidence.nicheMetadata.serviceStage || 
                                  'REGISTRADO';

                return (
                  <div 
                    key={evidence.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/70 relative overflow-hidden"
                  >
                    {/* Faixa lateral indicativa */}
                    <div 
                      className="absolute left-0 top-0 bottom-0 w-2"
                      style={{ backgroundColor: cfg.badgeColor }}
                    />

                    {/* Foto Carimbada */}
                    <div className="md:col-span-4 pl-1">
                      <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-300 shadow-sm bg-slate-900">
                        <img 
                          src={evidence.url} 
                          alt={`Evidência ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] font-mono px-1.5 py-0.5 rounded">
                          FOTO #{String(index + 1).padStart(2, '0')}
                        </span>
                      </div>
                    </div>

                    {/* Ficha Técnica da Evidência */}
                    <div className="md:col-span-8 flex flex-col justify-between space-y-2 text-xs">
                      <div>
                        <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                          <div className="flex items-center gap-2">
                            <span 
                              className="text-[10px] font-extrabold px-2 py-0.5 rounded text-white uppercase"
                              style={{ backgroundColor: cfg.badgeColor }}
                            >
                              {cfg.label}
                            </span>
                            <span className="font-bold text-slate-900">
                              Item #{index + 1} • {evidence.dateFormatted} às {evidence.timeFormatted}
                            </span>
                          </div>

                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-800">
                            {statusStr}
                          </span>
                        </div>

                        {/* Endereço e Coordenadas */}
                        <p className="text-slate-800 font-medium">
                          📍 {evidence.address}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                          {evidence.gpsVerified ? `GPS: ${evidence.coordinates.formattedDec} • Altitude: ${evidence.coordinates.altitude ?? "n/d"}m • Bússola: ${evidence.coordinates.heading ?? "n/d"}°` : "GPS não associado à origem da imagem"}
                        </p>

                        {/* Observação de Campo */}
                        <div className="mt-2 bg-white p-2.5 rounded-lg border border-slate-200">
                          <span className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                            Parecer Técnico / Observação de Campo:
                          </span>
                          <p className="text-slate-800 italic">
                            "{evidence.note || 'Conformidade atestada na data da captura.'}"
                          </p>
                        </div>
                      </div>

                      {/* Rodapé da Foto: Hash Antifraude e Operador */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-[10px] font-mono text-slate-500">
                        <span className="truncate">
                          RESP: <b>{evidence.operatorName}</b> ({evidence.operatorRole})
                        </span>
                        <span className="text-emerald-700 font-bold shrink-0 flex items-center gap-1">
                          <ShieldCheck size={12} />
                          SHA-256: {(evidence.manifestHashSha256 || evidence.hashSha256).slice(0, 14)}...
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* SEÇÃO DE ASSINATURAS DIGITAIS COM CANVAS INTERATIVO */}
          <div className="border-t-2 border-slate-900 pt-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  TERMO DE ENCERRAMENTO E HOMOLOGAÇÃO
                </h4>
                <p className="text-[11px] text-slate-600">
                  As partes declaram a exatidão dos fatos e evidências georreferenciadas aqui consignadas.
                </p>
              </div>

              {!isSigning && !signatureData && (
                <button
                  onClick={() => setIsSigning(true)}
                  className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-sm"
                >
                  <PenTool size={14} />
                  <span>Assinar no Dispositivo</span>
                </button>
              )}
            </div>

            {/* Painel Interativo de Assinatura Manual */}
            {isSigning && (
              <div className="mb-6 p-4 bg-slate-100 rounded-xl border border-slate-300">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-800">
                    Desenhe sua assinatura abaixo usando o dedo ou mouse:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={clearSignature}
                      className="flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 px-2 py-1 bg-white rounded border border-slate-300"
                    >
                      <RotateCcw size={12} />
                      <span>Limpar</span>
                    </button>
                    <button
                      onClick={() => setIsSigning(false)}
                      className="text-[11px] font-bold text-white bg-slate-900 px-3 py-1 rounded"
                    >
                      Concluir Assinatura
                    </button>
                  </div>
                </div>

                <canvas
                  ref={signatureCanvasRef}
                  width={600}
                  height={120}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="w-full h-28 bg-white border border-slate-300 rounded-lg cursor-crosshair touch-none"
                />
              </div>
            )}

            {/* Campos Formais de Assinatura */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-4">
              <div className="text-center">
                {signatureData ? (
                  <div className="h-16 flex items-center justify-center mb-1">
                    <img src={signatureData} alt="Assinatura" className="max-h-14 max-w-full" />
                  </div>
                ) : (
                  <div className="h-16 border-b border-slate-400 mb-1" />
                )}
                <p className="text-xs font-bold text-slate-900">{project.leadEngineer}</p>
                <p className="text-[10px] text-slate-500">Engenharia / Perito Responsável</p>
              </div>

              <div className="text-center">
                <div className="h-16 border-b border-slate-400 mb-1" />
                <p className="text-xs font-bold text-slate-900">{project.client}</p>
                <p className="text-[10px] text-slate-500">Supervisão / Fiscalização do Cliente</p>
              </div>
            </div>
          </div>

          {/* Rodapé Oficial da Certidão */}
          <div className="mt-8 pt-4 border-t border-slate-200 text-center text-[10px] text-slate-400">
            Timemark Pro • Plataforma Homologada para Diário de Obra, Laudos Periciais e Vistorias Georreferenciadas.
          </div>

        </div>

      </div>
    </div>
  );
};
