import React from 'react';
import { 
  Sliders, LocateFixed, CloudSun, MapPin, 
  Tag, Palette, CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { IndustryNiche, Coordinates, WeatherData } from '../types';
import { NICHE_CONFIGS } from '../data/mockData';

interface InspectorSidebarProps {
  currentNiche: IndustryNiche;
  onSelectNiche: (niche: IndustryNiche) => void;
  coordinates: Coordinates;
  gpsVerified: boolean;
  onRequestGps: () => void;
  isLocating: boolean;
  weather: WeatherData;
  onUpdateWeather: (weather: WeatherData) => void;
  address: string;
  onUpdateAddress: (address: string) => void;
  project: string;
  onUpdateProject: (project: string) => void;
  operator: string;
  onUpdateOperator: (operator: string) => void;
  note: string;
  onUpdateNote: (note: string) => void;
  colorTheme: string;
  onUpdateColorTheme: (color: string) => void;
  showMiniMap: boolean;
  onToggleMiniMap: () => void;

  // Metadados dinâmicos
  nicheStatus: string;
  onUpdateNicheStatus: (val: string) => void;
  nicheTag1: string;
  onUpdateNicheTag1: (val: string) => void;
  nicheTag2: string;
  onUpdateNicheTag2: (val: string) => void;
}

const COLOR_PALETTES = [
  { label: 'Timemark Laranja', value: '#f59e0b' },
  { label: 'Perícia Azul', value: '#3b82f6' },
  { label: 'Ponto Verde', value: '#10b981' },
  { label: 'Urgência Vermelho', value: '#ef4444' },
  { label: 'Ciano Técnico', value: '#06b6d4' },
  { label: 'Grafite Corporativo', value: '#64748b' },
];

export const InspectorSidebar: React.FC<InspectorSidebarProps> = ({
  currentNiche,
  onSelectNiche,
  coordinates,
  gpsVerified,
  onRequestGps,
  isLocating,
  weather,
  onUpdateWeather,
  address,
  onUpdateAddress,
  project,
  onUpdateProject,
  operator,
  onUpdateOperator,
  note,
  onUpdateNote,
  colorTheme,
  onUpdateColorTheme,
  showMiniMap,
  onToggleMiniMap,
  nicheStatus,
  onUpdateNicheStatus,
  nicheTag1,
  onUpdateNicheTag1,
  nicheTag2,
  onUpdateNicheTag2,
}) => {
  const currentConfig = NICHE_CONFIGS[currentNiche];

  return (
    <aside className="w-[min(24rem,100vw)] border-l border-slate-800 bg-slate-900/95 flex flex-col h-full overflow-y-auto text-slate-200 p-4 shrink-0 shadow-xl">
      
      {/* CABEÇALHO DO INSPECTOR */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
            <Sliders size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide">MODELO E DADOS</h2>
            <p className="text-[11px] text-slate-400">Customização em tempo real</p>
          </div>
        </div>
        <span 
          className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white uppercase"
          style={{ backgroundColor: currentConfig.badgeColor }}
        >
          {currentConfig.label.split(' ')[0]}
        </span>
      </div>

      {/* SEÇÃO 1: SELETOR DE MODELO DE ÁREA DE ATUAÇÃO */}
      <div className="mb-4">
        <label className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-2">
          ÁREA PROFISSIONAL (PROVA CAMPO)
        </label>
        
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {(Object.keys(NICHE_CONFIGS) as IndustryNiche[]).map((key) => {
            const cfg = NICHE_CONFIGS[key];
            const isSelected = currentNiche === key;
            return (
              <button
                key={key}
                onClick={() => onSelectNiche(key)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'border-amber-500/80 bg-amber-500/10 text-white shadow-sm'
                    : 'border-slate-800 hover:border-slate-700 bg-slate-800/40 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div 
                    className="w-2.5 h-8 rounded-full shrink-0"
                    style={{ backgroundColor: cfg.badgeColor }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate text-white">{cfg.label}</p>
                    <p className="text-[10px] text-slate-400 truncate">{cfg.shortDesc}</p>
                  </div>
                </div>
                {isSelected && <CheckCircle2 size={16} className="text-amber-400 shrink-0 ml-1" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* SEÇÃO 2: CAMPOS ESPECÍFICOS DO NICHO SELECIONADO */}
      <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 mb-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
            <Tag size={13} />
            Metadados Específicos do Nicho
          </span>
        </div>

        {/* Campo de Status Principal do Nicho */}
        <div>
          <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">
            {currentConfig.defaultStageLabel}
          </label>
          <div className="flex gap-1 flex-wrap mb-1.5">
            {currentConfig.defaultStages.map((stage) => (
              <button
                key={stage}
                onClick={() => onUpdateNicheStatus(stage)}
                className={`text-[10px] font-bold px-2 py-1 rounded-md border transition-all ${
                  nicheStatus === stage
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {stage}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={nicheStatus}
            onChange={(e) => onUpdateNicheStatus(e.target.value)}
            className="w-full text-xs bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
            placeholder="Digite ou escolha acima..."
          />
        </div>

        {/* Tags Complementares (Etapa, Cota, NF-e, OS, etc.) */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">
              {currentNiche === 'obra' ? 'Cota de Nível' : currentNiche === 'vistoria' ? 'Item / Apto' : currentNiche === 'ponto' ? 'Matrícula ID' : currentNiche === 'entrega' ? 'NF-e / Pacote' : 'Referência'}
            </label>
            <input
              type="text"
              value={nicheTag1}
              onChange={(e) => onUpdateNicheTag1(e.target.value)}
              className="w-full text-xs bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">
              {currentNiche === 'obra' ? 'CREA / ART' : currentNiche === 'vistoria' ? 'Perito / CNAI' : currentNiche === 'ponto' ? 'Cerca Virtual' : currentNiche === 'entrega' ? 'Placa Veículo' : 'OS Técnico'}
            </label>
            <input
              type="text"
              value={nicheTag2}
              onChange={(e) => onUpdateNicheTag2(e.target.value)}
              className="w-full text-xs bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>
      </div>

      {/* SEÇÃO 3: LOCALIZAÇÃO GPS & ENDEREÇO */}
      <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 mb-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin size={14} className="text-red-400" />
            Localização e Georreferência
          </span>
          <button
            onClick={onRequestGps}
            disabled={isLocating}
            className="flex items-center gap-1 text-[10px] font-bold text-amber-400 hover:text-amber-300 bg-amber-500/10 px-2 py-1 rounded-md border border-amber-500/30 transition-all active:scale-95 disabled:opacity-50"
          >
            <LocateFixed size={12} className={isLocating ? 'animate-spin' : ''} />
            <span>{isLocating ? 'Calibrando...' : 'Atualizar GPS'}</span>
          </button>
        </div>

        <div>
          <label className="block text-[10px] font-semibold text-slate-400 mb-1">Endereço informado pelo operador</label>
          <input
            type="text"
            value={address}
            onChange={(e) => onUpdateAddress(e.target.value)}
            className="w-full text-xs bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="bg-slate-900/90 rounded-lg p-2 border border-slate-800 text-[10px] font-mono space-y-0.5">
          <div className="flex justify-between text-slate-300">
            <span>Coordenadas Dec:</span>
            <span className={gpsVerified ? "text-emerald-400" : "text-amber-400"}>{gpsVerified ? coordinates.formattedDec : "Não validado"}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>DMS:</span>
            <span>{gpsVerified ? coordinates.formattedDms : "Não validado"}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Altitude / Precisão:</span>
            <span>{gpsVerified ? `${coordinates.altitude ?? "n/d"}m • ±${coordinates.accuracy}m` : "Não disponível"}</span>
          </div>
        </div>

        {/* Alternar Mini-Mapa GPS */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-slate-300 font-medium">Exibir Mini-Mapa no Carimbo</span>
          <button
            onClick={onToggleMiniMap}
            className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
              showMiniMap ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <div 
              className={`w-4 h-4 rounded-full bg-white transition-transform ${
                showMiniMap ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* SEÇÃO 4: DADOS DO PROJETO E RESPONSÁVEL */}
      <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 mb-4 space-y-2.5">
        <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
          Identificação do Registro
        </span>

        <div>
          <label className="block text-[10px] font-semibold text-slate-400 mb-1">Nome do Projeto / Obra</label>
          <input
            type="text"
            value={project}
            onChange={(e) => onUpdateProject(e.target.value)}
            className="w-full text-xs bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label className="block text-[10px] font-semibold text-slate-400 mb-1">Operador / Responsável Técnico</label>
          <input
            type="text"
            value={operator}
            onChange={(e) => onUpdateOperator(e.target.value)}
            className="w-full text-xs bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label className="block text-[10px] font-semibold text-slate-400 mb-1">Observação Rápida da Foto (Até 80 caracteres)</label>
          <textarea
            value={note}
            onChange={(e) => onUpdateNote(e.target.value)}
            maxLength={80}
            rows={2}
            className="w-full text-xs bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:outline-none focus:border-amber-400 resize-none"
            placeholder="Ex: Concretagem finalizada, vistoria sem avarias..."
          />
          <span className="text-[9px] text-slate-500 float-right">{note.length}/80</span>
        </div>
      </div>

      {/* SEÇÃO 5: PERSONALIZAÇÃO DE COR & CLIMA */}
      <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 mb-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Palette size={14} className="text-amber-400" />
            Identidade Visual do Carimbo
          </span>
        </div>

        <div className="flex items-center gap-2">
          {COLOR_PALETTES.map((palette) => (
            <button
              key={palette.value}
              onClick={() => onUpdateColorTheme(palette.value)}
              className={`w-7 h-7 rounded-full border-2 transition-transform ${
                colorTheme === palette.value ? 'scale-125 border-white shadow-lg' : 'border-transparent hover:scale-110'
              }`}
              style={{ backgroundColor: palette.value }}
              title={palette.label}
            />
          ))}
        </div>

        {/* Condição Climática */}
        <div className="pt-1 border-t border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
            <span className="flex items-center gap-1 text-[11px]">
              <CloudSun size={14} className="text-amber-400" />
              Clima no Registro:
            </span>
            <span className="font-semibold">{weather.temp === null ? weather.condition : `${weather.temp}°C • ${weather.condition}`}</span>
          </div>

          <div className="flex gap-1">
            {(['Não informado', 'Ensolarado', 'Parcialmente Nublado', 'Chuvoso'] as WeatherData['condition'][]).map((cond) => (
              <button
                key={cond}
                onClick={() => onUpdateWeather({ ...weather, condition: cond })}
                className={`text-[10px] px-2 py-1 rounded-md border flex-1 transition-all ${
                  weather.condition === cond
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300 font-bold'
                    : 'border-slate-800 bg-slate-800/50 text-slate-400 hover:text-white'
                }`}
              >
                {cond.split(' ')[0]}
              </button>
            ))}
          </div>

          <div className="mt-2 flex items-center gap-2">
            <label className="text-[10px] text-slate-400 shrink-0">Temperatura manual:</label>
            <input
              type="number"
              inputMode="decimal"
              value={weather.temp ?? ''}
              onChange={(e) => onUpdateWeather({ ...weather, temp: e.target.value === '' ? null : Number(e.target.value) })}
              placeholder="°C"
              className="w-20 text-xs bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white focus:outline-none focus:border-amber-400"
            />
            <span className="text-[9px] text-slate-500">dado informado, não meteorológico</span>
          </div>
        </div>
      </div>

      {/* NOTA DE INTEGRIDADE LOCAL */}
      <div className="mt-auto p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-start gap-2.5">
        <ShieldCheck size={18} className="text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-[11px] text-emerald-200">
          <p className="font-bold text-emerald-300">Integridade SHA-256 local</p>
          <p className="text-[10px] text-emerald-400/80 leading-relaxed mt-0.5">
            A foto original e o manifesto recebem SHA-256 real. O app não declara assinatura ICP-Brasil, NTP ou certificação jurídica externa.
          </p>
        </div>
      </div>

    </aside>
  );
};
