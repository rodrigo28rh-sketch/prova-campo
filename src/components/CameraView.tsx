import React, { useRef, useEffect, useState } from 'react';
import { 
  Camera, SwitchCamera, ImagePlus, Zap, ZapOff, Grid2X2, 
  FlipHorizontal2, Compass, ShieldCheck, MapPin,
  SplitSquareVertical, LocateFixed, SlidersHorizontal
} from 'lucide-react';
import { CaptureSource, IndustryNiche, Coordinates, WeatherData } from '../types';
import { NICHE_CONFIGS } from '../data/mockData';
import { getHeadingDirection } from '../utils/watermark';
import { validateImageFile } from '../utils/fileSecurity';
import { isNativeDevice, takeNativePhoto } from '../utils/nativeDevice';

interface CameraViewProps {
  currentNiche: IndustryNiche;
  onSelectNiche: (niche: IndustryNiche) => void;
  coordinates: Coordinates;
  gpsVerified: boolean;
  weather: WeatherData;
  address: string;
  project: string;
  operator: string;
  note: string;
  colorTheme: string;
  showMiniMap: boolean;
  nicheStatus?: string;
  nicheTag1?: string;
  nicheTag2?: string;
  onCapture: (sourceElement: HTMLVideoElement | HTMLImageElement, source: CaptureSource, originalFile?: File | null) => void | Promise<void>;
  onOpenBeforeAfter: () => void;
  onNotify: (message: string) => void;
  onRequestGps: () => void;
  isLocating: boolean;
  onOpenSettings: () => void;
}

export const CameraView: React.FC<CameraViewProps> = ({
  currentNiche,
  onSelectNiche,
  coordinates,
  gpsVerified,
  weather,
  address,
  project,
  operator,
  note,
  colorTheme,
  showMiniMap,
  nicheStatus,
  nicheTag1,
  nicheTag2,
  onCapture,
  onOpenBeforeAfter,
  onNotify,
  onRequestGps,
  isLocating,
  onOpenSettings,
}) => {
  const [streaming, setStreaming] = useState(false);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [flash, setFlash] = useState(false);
  const [sourceMode, setSourceMode] = useState<CaptureSource>('demo');
  const [torchSupported, setTorchSupported] = useState(false);
  const [importedFile, setImportedFile] = useState<File | null>(null);
  const [importedPreviewUrl, setImportedPreviewUrl] = useState<string | null>(null);
  const [grid, setGrid] = useState(true);
  const [levelMeter, setLevelMeter] = useState(true);
  const [mirrored, setMirrored] = useState(false);
  const [tiltAngle, setTiltAngle] = useState(0.8);
  const [capturingAnim, setCapturingAnim] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [cameraError, setCameraError] = useState<string | null>(null);
  const nativeMode = isNativeDevice();

  const videoRef = useRef<HTMLVideoElement>(null);
  const imageFallbackRef = useRef<HTMLImageElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoStartAttemptedRef = useRef(false);

  // Relógio em tempo real com precisão
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Sensor de orientação do aparelho (giroscópio para nível de bolha)
  useEffect(() => {
    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma !== null) {
        setTiltAngle(Number(event.gamma.toFixed(1)));
      }
    };
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, []);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  // Web/PWA mantém preview WebRTC; Android/iOS usam câmera nativa.
  useEffect(() => {
    if (nativeMode || autoStartAttemptedRef.current) return;
    autoStartAttemptedRef.current = true;
    const timer = window.setTimeout(() => { void startLiveCamera('environment'); }, 250);
    return () => window.clearTimeout(timer);
  }, [nativeMode]);

  async function captureWithNativeCamera() {
    if (!gpsVerified) {
      onNotify('Validando GPS antes da foto. Aguarde o indicador ficar verde e toque novamente na câmera.');
      onRequestGps();
      return;
    }
    try {
      setCapturingAnim(true);
      setCameraError(null);
      const result = await takeNativePhoto();
      await validateImageFile(result.file);
      setImportedFile(result.file);
      setImportedPreviewUrl(result.dataUrl);
      setSourceMode('camera');
      setStreaming(false);
      const image = new Image();
      image.onload = () => { void onCapture(image, 'camera', result.file); setCapturingAnim(false); };
      image.onerror = () => { setCapturingAnim(false); setCameraError('A câmera fotografou, mas a imagem não pôde ser carregada para o registro.'); };
      image.src = result.dataUrl;
    } catch (error) {
      setCapturingAnim(false);
      const code = error instanceof Error ? error.message : 'NATIVE_CAMERA_FAILED';
      const message = code === 'CAMERA_PERMISSION_DENIED'
        ? 'Permissão de câmera negada. Libere Câmera em Configurações > Apps > Prova Campo > Permissões.'
        : code.toLowerCase().includes('cancel') ? 'Captura cancelada.' : 'Não foi possível abrir a câmera nativa do Android.';
      setCameraError(message);
      onNotify(message);
    }
  }

  // Iniciar Câmera
  async function startLiveCamera(targetFacing = facing) {
    if (nativeMode) { await captureWithNativeCamera(); return; }
    try {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('MEDIA_DEVICES_UNAVAILABLE');
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: targetFacing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStreaming(true);
      setCameraError(null);
      setSourceMode('camera');
      setImportedFile(null);
      setImportedPreviewUrl(null);
      const videoTrack = stream.getVideoTracks()[0];
      const capabilities = videoTrack?.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
      setTorchSupported(Boolean(capabilities?.torch));
      setFlash(false);
    } catch (error) {
      setStreaming(false);
      setSourceMode('demo');
      const message = error instanceof DOMException && error.name === 'NotAllowedError'
        ? 'Permissão de câmera negada. No Android, abra Configurações > Apps > Prova Campo > Permissões > Câmera e permita o acesso.'
        : error instanceof DOMException && error.name === 'NotFoundError'
          ? 'Nenhuma câmera compatível foi encontrada neste aparelho.'
          : error instanceof DOMException && error.name === 'NotReadableError'
            ? 'A câmera está ocupada por outro aplicativo. Feche outros apps que usam a câmera e tente novamente.'
            : error instanceof Error && error.message === 'MEDIA_DEVICES_UNAVAILABLE'
              ? 'A câmera ao vivo não está disponível neste WebView. Confira a permissão e toque em Tentar novamente.'
              : 'Não foi possível iniciar a câmera. Confira a permissão do Prova Campo e tente novamente.';
      setCameraError(message);
      onNotify(message);
    }
  }

  function handleSwitchLens() {
    if (nativeMode) { onNotify('Use a troca de lente da câmera nativa do Android.'); return; }
    const nextFacing = facing === 'environment' ? 'user' : 'environment';
    setFacing(nextFacing);
    if (streaming) {
      startLiveCamera(nextFacing);
    }
  }

  async function handleImportPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await validateImageFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImportedPreviewUrl(reader.result);
          setSourceMode('imported');
          setImportedFile(file);
          setStreaming(false);
          if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
          }
          onNotify('Imagem validada. O registro será identificado como IMPORTADA.');
        }
      };
      reader.onerror = () => onNotify('Não foi possível ler a imagem selecionada.');
      reader.readAsDataURL(file);
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Imagem rejeitada por validação de segurança.');
    }
  }

  async function toggleTorch() {
    if (!streaming || !streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    const capabilities = track.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
    if (!capabilities?.torch) {
      setTorchSupported(false);
      setFlash(false);
      return;
    }
    const next = !flash;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setFlash(next);
      setTorchSupported(true);
    } catch {
      setFlash(false);
    }
  }

  function triggerShutter() {
    if (nativeMode) { void captureWithNativeCamera(); return; }
    const blocked = sourceMode === 'demo' || (sourceMode === 'camera' && !gpsVerified);
    if (blocked) return;
    setCapturingAnim(true);
    const sourceEl = streaming && videoRef.current ? videoRef.current : imageFallbackRef.current;
    if (sourceEl) void onCapture(sourceEl, sourceMode, sourceMode === 'imported' ? importedFile : null);
    setTimeout(() => setCapturingAnim(false), 300);
  }

  const timeFormatted = currentTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateFormatted = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    .format(currentTime)
    .toUpperCase()
    .replace(/ DE /g, ' ');

  const currentNicheConfig = NICHE_CONFIGS[currentNiche];
  const activeColor = colorTheme || currentNicheConfig.badgeColor;
  const shutterDisabled = nativeMode ? false : sourceMode === 'demo' || (sourceMode === 'camera' && !gpsVerified);

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center p-2 sm:p-4 min-h-0 bg-slate-950 overflow-hidden">
      
      {/* SELETOR RÁPIDO SUPERIOR DE NICHOS / MODELOS */}
      <div className="w-full max-w-2xl mb-2 sm:mb-3 z-20 flex items-center justify-between gap-2 overflow-x-auto pb-1 no-scrollbar">
        <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 p-1 rounded-xl backdrop-blur-md">
          {(Object.keys(NICHE_CONFIGS) as IndustryNiche[]).map((nicheKey) => {
            const cfg = NICHE_CONFIGS[nicheKey];
            const isSelected = currentNiche === nicheKey;
            return (
              <button
                key={nicheKey}
                onClick={() => onSelectNiche(nicheKey)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  isSelected
                    ? 'text-white shadow-md scale-105'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
                style={isSelected ? { backgroundColor: cfg.badgeColor } : {}}
              >
                <span>{cfg.label.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Botão de Antes e Depois */}
        <button
          onClick={onOpenBeforeAfter}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-cyan-500/40 text-cyan-400 text-xs font-semibold hover:bg-cyan-950/50 backdrop-blur-md shrink-0 transition-all shadow-sm"
        >
          <SplitSquareVertical size={15} />
          <span className="hidden sm:inline">Modo</span> Antes / Depois
        </button>
      </div>

      {/* VIEWFINDER DA CÂMERA */}
      <div className="relative w-full max-w-xl aspect-[3/4] max-h-[calc(100vh-175px)] rounded-2xl overflow-hidden bg-black shadow-2xl border border-slate-800 flex items-center justify-center">
        
        {/* Preview exclusivo da imagem importada. Nenhuma foto ficticia e usada no estado inicial. */}
        {(sourceMode === 'imported' || (nativeMode && sourceMode === 'camera')) && importedPreviewUrl && (
          <img
            ref={imageFallbackRef}
            src={importedPreviewUrl}
            alt="Imagem importada para registro"
            className="absolute inset-0 w-full h-full object-cover select-none"
          />
        )}

        {!streaming && sourceMode === 'demo' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950 text-slate-400 px-8 text-center">
            <Camera size={58} className={nativeMode ? 'text-emerald-400' : 'text-slate-600'} />
            <div>
              <p className="text-base font-black text-slate-100">{nativeMode ? 'Câmera nativa Android' : cameraError ? 'Câmera não disponível' : 'Iniciando câmera...'}</p>
              <p className="text-xs mt-1 max-w-xs">{nativeMode ? (gpsVerified ? 'GPS validado. Toque abaixo para abrir a câmera do aparelho.' : 'Primeiro valide o GPS; depois a câmera abrirá em tela cheia.') : (cameraError || 'Aguarde a permissão do navegador.')}</p>
              {nativeMode ? (
                <button onClick={() => void captureWithNativeCamera()} className="mt-4 px-5 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-black shadow-lg">{gpsVerified ? 'Abrir câmera' : 'Validar GPS primeiro'}</button>
              ) : cameraError && (
                <button onClick={() => void startLiveCamera('environment')} className="mt-2 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg">Tentar novamente</button>
              )}
            </div>
          </div>
        )}

        {/* Câmera Real via WebRTC */}
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted
          className={`absolute inset-0 w-full h-full object-cover select-none transition-opacity duration-300 ${
            streaming ? 'opacity-100' : 'opacity-0 pointer-events-none'
          } ${mirrored ? 'scale-x-[-1]' : ''}`}
        />

        {/* Flash Effect */}
        {capturingAnim && (
          <div className="absolute inset-0 bg-white z-50 animate-ping duration-150 pointer-events-none opacity-80" />
        )}

        {/* Grade de Enquadramento 3x3 */}
        {grid && (
          <div className="absolute inset-0 pointer-events-none z-10 grid grid-cols-3 grid-rows-3">
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20 flex items-center justify-center">
              <div className="w-3 h-3 border border-amber-400/60 rounded-full" />
            </div>
            <div className="border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div />
          </div>
        )}

        {/* Nível de Bolha / Inclinômetro para Engenharia Civil e Prumo */}
        {levelMeter && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full border border-white/20 text-[11px] text-white">
            <div className="w-16 h-2 bg-slate-800 rounded-full relative overflow-hidden flex items-center justify-center">
              <div className="w-1 h-full bg-emerald-400 absolute left-1/2 -translate-x-1/2" />
              <div 
                className="w-3 h-3 bg-amber-400 rounded-full absolute transition-transform duration-100"
                style={{ transform: `translateX(${Math.max(-28, Math.min(28, tiltAngle * 2))}px)` }}
              />
            </div>
            <span className="font-mono font-bold text-amber-400">{tiltAngle > 0 ? `+${tiltAngle}°` : `${tiltAngle}°`}</span>
            <span className="text-[9px] text-slate-400">{Math.abs(tiltAngle) < 1.0 ? 'NIVELADO' : 'AJUSTE'}</span>
          </div>
        )}

        {/* Controles de Câmera Sobrepostos (Topo) */}
        <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5 bg-slate-950/70 backdrop-blur-md p-1.5 rounded-full border border-white/15">
          <button
            onClick={() => void toggleTorch()}
            disabled={!streaming || !torchSupported}
            className={`p-2 rounded-full transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${flash ? 'text-amber-400 bg-white/10' : 'text-slate-300 hover:text-white'}`}
            title="Alternar Flash"
          >
            {flash ? <Zap size={18} /> : <ZapOff size={18} />}
          </button>
          <button
            onClick={() => setGrid(!grid)}
            className={`p-2 rounded-full transition-colors ${grid ? 'text-amber-400 bg-white/10' : 'text-slate-300 hover:text-white'}`}
            title="Alternar Grade"
          >
            <Grid2X2 size={18} />
          </button>
          <button
            onClick={() => setLevelMeter(!levelMeter)}
            className={`p-2 rounded-full transition-colors ${levelMeter ? 'text-amber-400 bg-white/10' : 'text-slate-300 hover:text-white'}`}
            title="Nível de Bolha"
          >
            <Compass size={18} />
          </button>
          <button
            onClick={() => setMirrored(!mirrored)}
            className={`p-2 rounded-full transition-colors ${mirrored ? 'text-amber-400 bg-white/10' : 'text-slate-300 hover:text-white'}`}
            title="Espelhar Câmera"
          >
            <FlipHorizontal2 size={18} />
          </button>
        </div>

        {/* Botão de Ativar Câmera Ao Vivo (se estiver com imagem) */}
        <div className="absolute top-3 left-3 z-30 flex items-center gap-1.5">
          {!streaming && (
            <button
              onClick={() => void startLiveCamera()}
              className="flex items-center gap-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full backdrop-blur-md border border-emerald-400/40 shadow-lg transition-all"
            >
              <Camera size={15} />
              <span className="hidden xs:inline">{nativeMode ? 'Abrir câmera' : 'Ativar câmera'}</span>
              <span className="xs:hidden">Câmera</span>
            </button>
          )}
          <button
            onClick={onRequestGps}
            disabled={isLocating}
            className={`flex items-center gap-1.5 text-white text-xs font-semibold px-3 py-1.5 rounded-full backdrop-blur-md border shadow-lg transition-all disabled:opacity-60 ${gpsVerified ? 'bg-sky-600/90 border-sky-400/40' : 'bg-amber-600/90 border-amber-400/40'}`}
            title="Atualizar localização GPS"
          >
            <LocateFixed size={15} className={isLocating ? 'animate-spin' : ''} />
            <span>{isLocating ? 'GPS...' : gpsVerified ? `±${coordinates.accuracy}m` : 'GPS'}</span>
          </button>
          <button
            onClick={onOpenSettings}
            className="lg:hidden flex items-center gap-1.5 bg-slate-900/85 hover:bg-slate-800 text-white text-xs font-semibold px-2.5 py-1.5 rounded-full backdrop-blur-md border border-white/20 shadow-lg transition-all"
            title="Dados da evidência"
          >
            <SlidersHorizontal size={15} />
            <span className="hidden sm:inline">Dados</span>
          </button>
        </div>

        {/* OVERLAY DO CARIMBO DO TIMEMARK EM TEMPO REAL */}
        <div className="absolute bottom-20 left-3 right-3 z-20 pointer-events-none">
          <div className="bg-slate-950/85 backdrop-blur-md rounded-xl p-3 border border-white/15 shadow-2xl relative overflow-hidden flex gap-3">
            {/* Faixa lateral de cor */}
            <div 
              className="absolute left-0 top-0 bottom-0 w-2 rounded-l-xl"
              style={{ backgroundColor: activeColor }}
            />

            {/* Conteúdo Principal do Carimbo */}
            <div className="flex-1 min-w-0 pl-1.5">
              {/* Linha 1: Badges */}
              <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                <span 
                  className="px-2 py-0.5 rounded text-[10px] font-bold text-white uppercase tracking-wide"
                  style={{ backgroundColor: activeColor }}
                >
                  {currentNicheConfig.label}
                </span>

                {nicheStatus && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/90 text-white uppercase tracking-wide">
                    {nicheStatus}
                  </span>
                )}

                <span className="text-[10px] text-slate-400 font-medium">
                  {weather.condition}{weather.temp === null ? '' : ` • ${weather.temp}°C`} • 🧭 {getHeadingDirection(coordinates.heading)} • {gpsVerified ? `GPS ±${coordinates.accuracy}m` : 'GPS não validado'}
                </span>
              </div>

              {/* Linha 2: Hora e Data Gigantes */}
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-white">
                  {timeFormatted}
                </span>
                <span className="text-xs sm:text-sm font-bold uppercase" style={{ color: activeColor }}>
                  {dateFormatted}
                </span>
              </div>

              {/* Linha 3: Endereço e GPS */}
              <p className="text-xs text-white font-medium truncate flex items-center gap-1">
                <MapPin size={12} className="text-red-400 shrink-0" />
                <span className="truncate">{address || 'Endereço não informado'}</span>
              </p>
              <p className="text-[10px] font-mono text-slate-400 truncate">
                {gpsVerified ? `GPS: ${coordinates.formattedDec} • Alt: ${coordinates.altitude ?? 'n/d'}m` : 'GPS: aguardando localização válida'}
              </p>

              {/* Linha 4: Metadados do Nicho e Projeto */}
              <p className="text-[11px] text-slate-200 font-semibold truncate mt-0.5">
                {nicheTag1 && <span className="text-amber-400">[{nicheTag1}] </span>}
                {nicheTag2 && <span className="text-sky-300">[{nicheTag2}] </span>}
                {project} • {operator}
              </p>

              {/* Linha 5: Observação e Selo Antifraude */}
              <p className="text-[10px] text-slate-300 italic truncate mt-0.5">
                "{note || 'Registro verificado no local de trabalho.'}"
              </p>
            </div>

            {/* Mini-mapa GPS Integrado (Estilo Timemark Original) */}
            {showMiniMap && (
              <div className="hidden xs:flex flex-col items-center justify-between w-24 sm:w-28 bg-slate-900 border border-slate-700/60 rounded-lg p-1.5 relative overflow-hidden shrink-0">
                <div className="text-[8px] font-bold text-sky-400 tracking-wider">📡 GPS RADAR</div>
                
                {/* Visual do Radar / Mini-Mapa */}
                <div className="w-12 h-12 relative flex items-center justify-center my-1">
                  <div className="absolute inset-0 rounded-full border border-sky-500/30 animate-ping opacity-30" />
                  <div className="absolute inset-1 rounded-full border border-sky-500/40" />
                  <div className="absolute inset-3 rounded-full border border-sky-500/50" />
                  <div className="w-2 h-2 rounded-full bg-red-500 shadow-md shadow-red-500/50" />
                </div>

                <div className="text-[7px] font-mono text-slate-400 truncate w-full text-center">
                  {gpsVerified ? coordinates.formattedDec.split(',')[0] : 'SEM FIX'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* BARRA DE CONTROLES INFERIOR: OBTURADOR, TROCA DE LENTE E IMPORTAÇÃO */}
        <div className="absolute bottom-2 left-0 right-0 z-30 flex items-center justify-center gap-6 sm:gap-10 pb-1">
          
          {/* Botão de Importar Imagem Externa */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-12 h-12 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/20 flex items-center justify-center backdrop-blur-md transition-all active:scale-95 shadow-lg"
            title="Importar Foto da Galeria"
          >
            <ImagePlus size={20} />
          </button>

          {/* OBTURADOR PRINCIPAL (SHUTTER) */}
          <button
            onClick={triggerShutter}
            disabled={shutterDisabled}
            className="w-16 h-16 sm:w-18 sm:h-18 rounded-full border-4 border-white p-1 flex items-center justify-center transition-all active:scale-90 hover:scale-105 shadow-2xl disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
            style={{ borderColor: activeColor }}
            title={sourceMode === 'demo' ? 'Ative a câmera ou importe uma foto' : sourceMode === 'camera' && !gpsVerified ? 'Atualize o GPS antes da captura de campo' : 'Registrar evidência'}
          >
            <div 
              className="w-full h-full rounded-full transition-transform"
              style={{ backgroundColor: activeColor }}
            />
          </button>

          {/* Botão de Alternar Câmera Frontal / Traseira */}
          <button
            onClick={handleSwitchLens}
            className="w-12 h-12 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/20 flex items-center justify-center backdrop-blur-md transition-all active:scale-95 shadow-lg"
            title="Alternar Lente (Frontal/Traseira)"
          >
            <SwitchCamera size={20} />
          </button>
        </div>
      </div>

      {/* Input Oculto de Arquivo */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleImportPhoto}
        className="hidden"
      />

      <div className="mt-2 text-center">
        <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
          <ShieldCheck size={14} className="text-emerald-400" />
          <span>{nativeMode ? (gpsVerified ? 'Android nativo pronto • GPS validado • toque em Câmera ou no obturador' : 'Android nativo pronto • valide o GPS para liberar a captura') : sourceMode === 'camera' ? (gpsVerified ? 'Captura de campo pronta • GPS validado • SHA-256 real no registro' : 'Atualize o GPS para habilitar captura de campo') : sourceMode === 'imported' ? 'Imagem importada será identificada permanentemente como IMPORTADA' : 'Câmera inativa - ative a câmera ou importe uma imagem'}</span>
        </p>
      </div>
    </div>
  );
};
