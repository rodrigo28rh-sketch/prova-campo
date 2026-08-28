import { useEffect, useState, useRef } from 'react';
import { 
  Camera, GalleryHorizontalEnd, FileText, 
  FolderKanban, Check, Menu, X, Cloud
} from 'lucide-react';
import confetti from 'canvas-confetti';

import { CaptureSource, CapturedEvidence, Coordinates, IndustryNiche, ProjectWorkspace, WeatherData } from './types';
import { INITIAL_WEATHER, NICHE_CONFIGS } from './data/mockData';
import { CameraView } from './components/CameraView';
import { InspectorSidebar } from './components/InspectorSidebar';
import { GalleryView } from './components/GalleryView';
import { ReportsView } from './components/ReportsView';
import { BeforeAfterModal } from './components/BeforeAfterModal';
import { TeamspaceModal } from './components/TeamspaceModal';
import { AuthCertModal } from './components/AuthCertModal';
import { CloudAuthModal } from './components/CloudAuthModal';
import { drawWatermarkOnCanvas } from './utils/watermark';
import { blobToDataUrl, buildManifestV3, canvasToBlob, createIntegrityManifestHash, sha256Blob } from './utils/integrity';
import { fitRenderDimensions } from './utils/fileSecurity';
import { archiveEvidenceInStore, getLatestManifestHash, loadEvidences, saveEvidence, updateEvidenceInStore } from './utils/evidenceStore';
import { createLocalProject, loadWorkspaceState, saveWorkspaceState } from './utils/workspaceStore';
import { archiveCloudEvidence, CloudSession, isCloudConfigured, listCloudProjects, loadCloudSession, requestPasswordRecovery, restoreCloudEvidences, signInWithPassword, signOutCloud, syncEvidenceToCloud, validateSession } from './utils/supabaseHttp';
import { getDevicePosition } from './utils/nativeDevice';

function decimalToDms(value: number, latitude: boolean): string {
  const absolute = Math.abs(value);
  const degrees = Math.floor(absolute);
  const minutesFloat = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesFloat);
  const seconds = ((minutesFloat - minutes) * 60).toFixed(1);
  const direction = latitude ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E');
  return `${degrees}°${minutes}\'${seconds}"${direction}`;
}

export default function App() {
  // Navegação Principal
  const [activeTab, setActiveTab] = useState<'camera' | 'galeria' | 'relatorios'>('camera');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  // Projeto e Equipe local. Nuvem só é anunciada quando backend real estiver configurado.
  const initialWorkspaceRef = useRef(loadWorkspaceState());
  const [projects, setProjects] = useState<ProjectWorkspace[]>(initialWorkspaceRef.current.projects);
  const [currentProject, setCurrentProject] = useState<ProjectWorkspace>(() =>
    initialWorkspaceRef.current.projects.find((project) => project.id === initialWorkspaceRef.current.currentProjectId)
      ?? initialWorkspaceRef.current.projects[0]
  );
  const [isTeamspaceOpen, setIsTeamspaceOpen] = useState(false);

  // Nicho de Atuação Ativo
  const [currentNiche, setCurrentNiche] = useState<IndustryNiche>('obra');
  const [nicheStatus, setNicheStatus] = useState('Concretagem de Laje');
  const [nicheTag1, setNicheTag1] = useState('');
  const [nicheTag2, setNicheTag2] = useState('');

  // Coordenadas GPS e Localização
  const [coordinates, setCoordinates] = useState<Coordinates>({
    latitude: 0,
    longitude: 0,
    altitude: null,
    accuracy: 0,
    formattedDms: 'GPS não validado',
    formattedDec: 'GPS não validado',
    heading: null,
  });
  const [address, setAddress] = useState(initialWorkspaceRef.current.projects.find((project) => project.id === initialWorkspaceRef.current.currentProjectId)?.address ?? '');
  const [isLocating, setIsLocating] = useState(false);
  const [gpsVerified, setGpsVerified] = useState(false);
  const [gpsCapturedAt, setGpsCapturedAt] = useState<string | null>(null);

  // Clima e Identificação
  const [weather, setWeather] = useState<WeatherData>(INITIAL_WEATHER);
  const [operator, setOperator] = useState(initialWorkspaceRef.current.operator);
  const [note, setNote] = useState('');
  const [colorTheme, setColorTheme] = useState('#f59e0b');
  const [showMiniMap, setShowMiniMap] = useState(true);

  // Evidências e Histórico
  const [evidences, setEvidences] = useState<CapturedEvidence[]>([]);
  const [selectedCertEvidence, setSelectedCertEvidence] = useState<CapturedEvidence | null>(null);
  const [isBeforeAfterOpen, setIsBeforeAfterOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cloudSession, setCloudSession] = useState<CloudSession | null>(() => loadCloudSession());
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const cloudConfigured = isCloudConfigured();

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadEvidences()
      .then((stored) => {
        if (!cancelled) setEvidences(stored);
      })
      .catch(() => {
        if (!cancelled) showToast('Armazenamento offline indisponível neste navegador.');
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    saveWorkspaceState({
      projects,
      currentProjectId: currentProject.id,
      operator,
    });
  }, [projects, currentProject.id, operator]);

  useEffect(() => {
    if (!cloudSession || !cloudConfigured) return;
    let cancelled = false;
    validateSession(cloudSession)
      .then((session) => { if (!cancelled) setCloudSession(session); })
      .catch(() => { if (!cancelled) setCloudSession(null); });
    return () => { cancelled = true; };
  }, []);

  function updateCurrentProject(patch: Partial<ProjectWorkspace>) {
    setCurrentProject((current) => {
      const updated = { ...current, ...patch };
      setProjects((items) => items.map((item) => item.id === current.id ? updated : item));
      return updated;
    });
  }

  function replaceProject(updated: ProjectWorkspace) {
    setProjects((items) => items.map((item) => item.id === updated.id ? updated : item));
    setCurrentProject((current) => current.id === updated.id ? updated : current);
  }

  async function syncOneEvidence(evidence: CapturedEvidence, project: ProjectWorkspace, sessionOverride?: CloudSession) {
    const session = sessionOverride ?? cloudSession;
    if (!session || !cloudConfigured) return;
    try {
      const result = await syncEvidenceToCloud(session, project, evidence);
      setCloudSession(result.session);
      if (result.project.cloudId && result.project.cloudId !== project.cloudId) replaceProject(result.project);
      setEvidences((items) => items.map((item) => item.id === evidence.id ? result.evidence : item));
      await updateEvidenceInStore(result.evidence);
      showToast('Evidência sincronizada e atestada pelo servidor.');
    } catch (error) {
      const failed = { ...evidence, serverAttestation: { status: 'failed' as const } };
      setEvidences((items) => items.map((item) => item.id === evidence.id ? failed : item));
      await updateEvidenceInStore(failed).catch(() => undefined);
      showToast(`Salva offline; sincronização pendente: ${error instanceof Error ? error.message : 'falha de rede'}`);
    }
  }

  async function syncPending(session: CloudSession) {
    const stored = await loadEvidences();
    const pending = stored
      .filter((item) => item.serverAttestation?.status !== 'verified')
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    for (const evidence of pending) {
      const project = projects.find((item) => item.name === evidence.project) ?? currentProject;
      await syncOneEvidence(evidence, project, session);
    }
  }

  async function handleCloudSignIn(email: string, password: string) {
    setCloudBusy(true);
    try {
      const session = await signInWithPassword(email, password);
      setCloudSession(session);
      const cloudProjects = await listCloudProjects(session);
      if (cloudProjects.length) {
        setProjects((existing) => {
          const byCloud = new Map(existing.filter((p) => p.cloudId).map((p) => [p.cloudId, p]));
          return [...existing, ...cloudProjects.filter((p) => !byCloud.has(p.cloudId))];
        });
      }
      await syncPending(session);
      showToast('Nuvem conectada. Sincronização concluída ou enfileirada.');
    } finally { setCloudBusy(false); }
  }

  async function handleRestoreCloud() {
    if (!cloudSession) return;
    setCloudBusy(true);
    try {
      const result = await restoreCloudEvidences(cloudSession);
      const local = await loadEvidences();
      const map = new Map(local.map((item) => [item.id, item]));
      for (const evidence of result.evidences) { map.set(evidence.id, evidence); await updateEvidenceInStore(evidence); }
      const merged = [...map.values()].sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setEvidences(merged);
      showToast(`Nuvem recuperada: ${result.evidences.length} evidência(s)${result.failures ? `, ${result.failures} falha(s)` : ''}.`);
    } finally { setCloudBusy(false); }
  }

  function handleCreateProject(input: { name: string; code: string; client: string; address: string }) {
    const project = createLocalProject(input);
    setProjects((items) => [...items, project]);
    setCurrentProject(project);
    setCurrentNiche(project.defaultNiche);
    setAddress(project.address);
    showToast(`Projeto criado: ${project.name}`);
  }

  // Quando o nicho muda, atualizamos os campos padrões
  function handleSelectNiche(niche: IndustryNiche) {
    setCurrentNiche(niche);
    const cfg = NICHE_CONFIGS[niche];
    setColorTheme(cfg.badgeColor);
    setNicheStatus(cfg.defaultStages[0] || 'Conforme');

    setNicheTag1('');
    setNicheTag2('');
    setNote('');

    showToast(`Modelo alterado para: ${cfg.label}`);
  }

  // Toast
  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }

  // Localização real: plugin nativo no app e Geolocation API no navegador.
  async function requestRealLocation() {
    setIsLocating(true);
    setGpsVerified(false);
    setGpsCapturedAt(null);
    try {
      const pos = await getDevicePosition();
      const lat = pos.latitude;
      const lng = pos.longitude;
      const acc = Number(pos.accuracy.toFixed(1));
      const alt = pos.altitude === null ? null : Math.round(pos.altitude);
      const head = pos.heading === null ? null : Math.round(pos.heading);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(acc) || acc > 50) {
        showToast(`GPS ainda sem precisão suficiente (±${Number.isFinite(acc) ? acc : '?'}m). Vá para área aberta e tente novamente.`);
        return;
      }
      const latDms = decimalToDms(lat, true);
      const lngDms = decimalToDms(lng, false);
      const capturedAt = new Date(pos.timestamp || Date.now()).toISOString();
      setCoordinates({ latitude: lat, longitude: lng, altitude: alt, accuracy: acc, formattedDec: `${lat.toFixed(6)}, ${lng.toFixed(6)}`, formattedDms: `${latDms} ${lngDms}`, heading: head });
      setGpsCapturedAt(capturedAt);
      setGpsVerified(true);
      showToast(`GPS nativo validado com precisão de ±${acc}m.`);
    } catch (error) {
      const code = error instanceof Error ? error.message : 'LOCATION_FAILED';
      const msg = code === 'LOCATION_PERMISSION_DENIED'
        ? 'Permissão de localização negada. No Android, libere Localização para o Prova Campo.'
        : code === 'LOCATION_UNAVAILABLE' ? 'Localização não disponível neste dispositivo.' : 'Não foi possível obter uma posição GPS válida.';
      showToast(msg);
    } finally {
      setIsLocating(false);
    }
  }

  // Captura com SHA-256 real dos bytes originais + manifesto determinístico.
  async function handleCapture(sourceEl: HTMLVideoElement | HTMLImageElement, captureSource: CaptureSource, importedFile?: File | null) {
    if (captureSource === 'demo') {
      showToast('Ative a câmera real ou importe uma imagem antes de registrar.');
      return;
    }

    if (!operator.trim()) {
      setMobileInspectorOpen(true);
      showToast('Informe o operador responsável antes de registrar a evidência.');
      return;
    }

    const gpsAgeMs = gpsCapturedAt ? Date.now() - new Date(gpsCapturedAt).getTime() : Number.POSITIVE_INFINITY;
    const freshGps = gpsVerified && gpsAgeMs <= 120000;
    if (captureSource === 'camera' && !freshGps) {
      setGpsVerified(false);
      showToast('Atualize o GPS. A captura de campo exige posição válida obtida nos últimos 2 minutos.');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const isVideo = sourceEl instanceof HTMLVideoElement;
    const width = isVideo ? sourceEl.videoWidth : sourceEl.naturalWidth;
    const height = isVideo ? sourceEl.videoHeight : sourceEl.naturalHeight;
    if (!width || !height) {
      showToast('A imagem ainda não está pronta para captura.');
      return;
    }

    const renderSize = fitRenderDimensions(width, height);
    canvas.width = renderSize.width;
    canvas.height = renderSize.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      // 1) Preserva os pixels originais antes de qualquer carimbo.
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(sourceEl, 0, 0, renderSize.width, renderSize.height);
      const cleanCaptureBlob = await canvasToBlob(canvas, 'image/jpeg', 0.96);
      const originalBlob = importedFile ?? cleanCaptureBlob;
      const originalHashSha256 = await sha256Blob(originalBlob);
      const originalUrl = await blobToDataUrl(originalBlob);

      // 2) Metadados do momento do registro. O horário é do dispositivo, sem alegação de NTP.
      const now = new Date();
      const dateFormatted = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
        .format(now)
        .toUpperCase()
        .replace(/ DE /g, ' ');
      const timeFormatted = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      const gpsAssociated = captureSource === 'camera' && freshGps;
      const evidenceAddress = address.trim() || (captureSource === 'imported'
        ? 'Endereço não informado na importação'
        : 'Endereço não informado');
      const evidenceOperator = operator.trim() || 'Não identificado';
      const evidenceMetadata: CapturedEvidence['nicheMetadata'] = {
        workStage: currentNiche === 'obra' ? nicheStatus : undefined,
        creaNumber: currentNiche === 'obra' ? nicheTag2 : undefined,
        levelQuota: currentNiche === 'obra' ? nicheTag1 : undefined,
        inspectionStatus: currentNiche === 'vistoria' ? (nicheStatus as CapturedEvidence['nicheMetadata']['inspectionStatus']) : undefined,
        assetIdentifier: currentNiche === 'vistoria' ? nicheTag1 : undefined,
        clockType: currentNiche === 'ponto' ? (nicheStatus as CapturedEvidence['nicheMetadata']['clockType']) : undefined,
        employeeId: currentNiche === 'ponto' ? nicheTag1 : undefined,
        invoiceNumber: currentNiche === 'entrega' ? nicheTag1 : undefined,
        vehiclePlate: currentNiche === 'entrega' ? nicheTag2 : undefined,
        serviceStage: currentNiche === 'tecnico' ? (nicheStatus as CapturedEvidence['nicheMetadata']['serviceStage']) : undefined,
      };

      const previousManifestHashSha256 = await getLatestManifestHash(currentProject.name);

      const evidenceCoordinates: Coordinates = gpsAssociated ? { ...coordinates } : {
        latitude: 0, longitude: 0, altitude: null, accuracy: 0,
        formattedDms: 'GPS não associado à origem da imagem',
        formattedDec: 'GPS não associado à origem da imagem',
        heading: null,
      };

      // 3) Gera versão carimbada usando o hash do manifesto.
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(sourceEl, 0, 0, renderSize.width, renderSize.height);
      const draftEvidence: CapturedEvidence = {
        id: 'draft',
        url: '',
        originalUrl,
        timestamp: now.toISOString(),
        dateFormatted,
        timeFormatted,
        niche: currentNiche,
        project: currentProject.name,
        address: evidenceAddress,
        coordinates: evidenceCoordinates,
        weather: { ...weather },
        operatorName: evidenceOperator,
        operatorRole: 'Operador do registro',
        note: note.trim(),
        hashSha256: '',
        originalHashSha256,
        integrityVersion: '3',
        captureSource,
        gpsVerified: gpsAssociated,
        gpsCapturedAt: gpsAssociated ? gpsCapturedAt : null,
        timeSource: 'device',
        integrityStatus: 'local-sha256',
        nicheMetadata: evidenceMetadata,
        previousManifestHashSha256,
        serverAttestation: { status: 'pending' },
      };
      const manifest = buildManifestV3(draftEvidence, originalHashSha256);
      const manifestHashSha256 = await createIntegrityManifestHash(manifest);

      drawWatermarkOnCanvas(ctx, renderSize.width, renderSize.height, {
        niche: currentNiche,
        dateStr: dateFormatted,
        timeStr: timeFormatted,
        address: evidenceAddress,
        coordsDec: evidenceCoordinates.formattedDec,
        coordsDms: evidenceCoordinates.formattedDms,
        altitude: evidenceCoordinates.altitude,
        heading: evidenceCoordinates.heading,
        project: currentProject.name,
        operator: evidenceOperator,
        note: note.trim(),
        colorTheme,
        weatherStr: weather.temp === null ? weather.condition : `${weather.condition} ${weather.temp}°C`,
        hashSha256: manifestHashSha256,
        showMiniMap: showMiniMap && gpsAssociated,
        nicheTag1,
        nicheTag2,
        nicheStatus,
        captureSource,
        gpsAccuracy: evidenceCoordinates.accuracy,
        gpsVerified: gpsAssociated,
      });

      const stampedBlob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
      const stampedHashSha256 = await sha256Blob(stampedBlob);
      const stampedUrl = await blobToDataUrl(stampedBlob);

      const newEvidence: CapturedEvidence = {
        id: `evidence-${now.getTime()}-${manifestHashSha256.slice(0, 8)}`,
        url: stampedUrl,
        originalUrl,
        timestamp: now.toISOString(),
        dateFormatted,
        timeFormatted,
        niche: currentNiche,
        project: currentProject.name,
        address: evidenceAddress,
        coordinates: evidenceCoordinates,
        weather: { ...weather },
        operatorName: evidenceOperator,
        operatorRole: 'Operador do registro',
        note: note.trim(),
        hashSha256: manifestHashSha256,
        originalHashSha256,
        stampedHashSha256,
        manifestHashSha256,
        integrityVersion: '3',
        captureSource,
        gpsVerified: gpsAssociated,
        gpsCapturedAt: gpsAssociated ? gpsCapturedAt : null,
        timeSource: 'device',
        integrityStatus: 'local-sha256',
        nicheMetadata: evidenceMetadata,
        previousManifestHashSha256: draftEvidence.previousManifestHashSha256,
        serverAttestation: { status: 'pending' },
      };

      setEvidences((previous) => [newEvidence, ...previous]);
      await saveEvidence(newEvidence);
      updateCurrentProject({ totalEvidences: currentProject.totalEvidences + 1 });
      if (cloudSession) void syncOneEvidence(newEvidence, currentProject);
      confetti({ particleCount: 20, spread: 55, origin: { y: 0.85 } });
      showToast(captureSource === 'camera'
        ? 'Evidência de campo salva com GPS e SHA-256 real.'
        : 'Imagem importada salva e identificada como IMPORTADA com SHA-256 real.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha desconhecida ao registrar a evidência.';
      showToast(`Falha no registro: ${message}`);
    }
  }

  function handleDeleteEvidence(id: string) {
    const target = evidences.find((evidence) => evidence.id === id);
    setEvidences((previous) => previous.filter((evidence) => evidence.id !== id));
    void archiveEvidenceInStore(id)
      .then(() => {
        if (target?.project === currentProject.name) {
          updateCurrentProject({ totalEvidences: Math.max(0, currentProject.totalEvidences - 1) });
        }
        if (cloudSession && target?.cloudProjectId) {
          void archiveCloudEvidence(cloudSession, target.cloudProjectId, target.id, 'Arquivado pelo operador').catch(() => showToast('Arquivado localmente; arquivamento na nuvem ficou pendente.'));
        }
        showToast('Registro arquivado. O elo de integridade foi preservado.');
      })
      .catch(() => {
        void loadEvidences().then(setEvidences).catch(() => undefined);
        showToast('Não foi possível arquivar o registro. Nenhum dado foi apagado.');
      });
  }

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden font-sans select-none">
      
      {/* BARRA SUPERIOR DE NAVEGAÇÃO / HEADER EXECUTIVO */}
      <header className="h-14 sm:h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-3 sm:px-6 shrink-0 z-30 shadow-md">
        
        {/* LOGO PROVA CAMPO */}
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="sm:hidden p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20">
              <Camera size={20} strokeWidth={2.5} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black tracking-wider text-base text-white">PROVA CAMPO</span>
                <span className="text-[10px] font-extrabold bg-emerald-500 text-slate-950 px-1.5 py-0.2 rounded font-mono">
                  V2.5
                </span>
              </div>
              <p className="text-[9px] text-slate-400 font-medium tracking-tight hidden xs:block">
                Evidências de campo • GPS • SHA-256 • Relatórios
              </p>
            </div>
          </div>
        </div>

        {/* NAVEGAÇÃO PRINCIPAL DAS ABAS (DESKTOP) */}
        <nav className="hidden sm:flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('camera')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'camera'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Camera size={15} />
            <span>Câmera de Campo</span>
          </button>

          <button
            onClick={() => setActiveTab('galeria')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'galeria'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <GalleryHorizontalEnd size={15} />
            <span>Registros ({evidences.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('relatorios')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'relatorios'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FileText size={15} />
            <span>Relatórios & RDO</span>
          </button>
        </nav>

        {/* SELETOR DE TEAMSPACE / PROJETOS DA EQUIPE */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => setIsTeamspaceOpen(true)}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs transition-all shadow-sm max-w-[150px] sm:max-w-[210px]"
            title="Trocar Projeto no Teamspace"
          >
            <FolderKanban size={15} className="text-amber-400 shrink-0" />
            <div className="text-left truncate min-w-0">
              <p className="font-bold truncate text-[11px] text-white leading-tight">{currentProject.name}</p>
              <p className="text-[9px] text-slate-400 truncate">{currentProject.code}</p>
            </div>
          </button>

          <button
            onClick={() => setCloudModalOpen(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[10px] font-bold ${cloudSession ? 'bg-sky-500/10 border-sky-500/30 text-sky-300' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
            title="Nuvem Prova Campo"
          >
            <Cloud size={14} />
            <span className="hidden md:inline">{cloudSession ? 'NUVEM ON' : 'NUVEM'}</span>
          </button>

          <div className="hidden md:flex items-center gap-1.5 text-[11px] text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-1 rounded-lg">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono font-bold">{gpsVerified ? `GPS ±${coordinates.accuracy}m` : 'GPS PENDENTE'}</span>
          </div>
        </div>
      </header>

      {/* MENU MOBILE EXPANSÍVEL */}
      {mobileMenuOpen && (
        <div className="sm:hidden bg-slate-900 border-b border-slate-800 p-3 z-40 space-y-2 animate-in slide-in-from-top-2">
          <button
            onClick={() => { setActiveTab('camera'); setMobileMenuOpen(false); }}
            className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-xs font-bold ${
              activeTab === 'camera' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Camera size={16} />
            <span>Câmera de Campo com Carimbo</span>
          </button>
          <button
            onClick={() => { setActiveTab('galeria'); setMobileMenuOpen(false); }}
            className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-xs font-bold ${
              activeTab === 'galeria' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <GalleryHorizontalEnd size={16} />
            <span>Galeria de Registros ({evidences.length})</span>
          </button>
          <button
            onClick={() => { setActiveTab('relatorios'); setMobileMenuOpen(false); }}
            className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-xs font-bold ${
              activeTab === 'relatorios' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <FileText size={16} />
            <span>Central de Relatórios, RDO e PDF</span>
          </button>
        </div>
      )}

      {/* ÁREA DE TRABALHO PRINCIPAL */}
      <main className="flex-1 flex min-h-0 relative overflow-hidden">
        {activeTab === 'camera' && (
          <>
            <CameraView
              currentNiche={currentNiche}
              onSelectNiche={handleSelectNiche}
              coordinates={coordinates}
              gpsVerified={gpsVerified}
              weather={weather}
              address={address}
              project={currentProject.name}
              operator={operator}
              note={note}
              colorTheme={colorTheme}
              showMiniMap={showMiniMap}
              nicheStatus={nicheStatus}
              nicheTag1={nicheTag1}
              nicheTag2={nicheTag2}
              onCapture={handleCapture}
              onOpenBeforeAfter={() => setIsBeforeAfterOpen(true)}
              onNotify={showToast}
              onRequestGps={requestRealLocation}
              isLocating={isLocating}
              onOpenSettings={() => setMobileInspectorOpen(true)}
            />

            {/* Painel Lateral Inspector no Desktop */}
            <div className="hidden lg:block">
              <InspectorSidebar
                currentNiche={currentNiche}
                onSelectNiche={handleSelectNiche}
                coordinates={coordinates}
                gpsVerified={gpsVerified}
                onRequestGps={requestRealLocation}
                isLocating={isLocating}
                weather={weather}
                onUpdateWeather={setWeather}
                address={address}
                onUpdateAddress={(value) => { setAddress(value); updateCurrentProject({ address: value }); }}
                project={currentProject.name}
                onUpdateProject={(name) => updateCurrentProject({ name })}
                operator={operator}
                onUpdateOperator={setOperator}
                note={note}
                onUpdateNote={setNote}
                colorTheme={colorTheme}
                onUpdateColorTheme={setColorTheme}
                showMiniMap={showMiniMap}
                onToggleMiniMap={() => setShowMiniMap(!showMiniMap)}
                nicheStatus={nicheStatus}
                onUpdateNicheStatus={setNicheStatus}
                nicheTag1={nicheTag1}
                onUpdateNicheTag1={setNicheTag1}
                nicheTag2={nicheTag2}
                onUpdateNicheTag2={setNicheTag2}
              />
            </div>
          </>
        )}

        {activeTab === 'galeria' && (
          <GalleryView
            evidences={evidences}
            onGoToCamera={() => setActiveTab('camera')}
            onDeleteEvidence={handleDeleteEvidence}
            onOpenCertModal={(evidence) => setSelectedCertEvidence(evidence)}
          />
        )}

        {activeTab === 'relatorios' && (
          <ReportsView
            project={currentProject}
            evidences={evidences}
            onGoToCamera={() => setActiveTab('camera')}
          />
        )}
      </main>

      {/* NAVEGAÇÃO MOBILE SEMPRE VISÍVEL */}
      <nav className="sm:hidden shrink-0 grid grid-cols-3 gap-1 bg-slate-950 border-t border-slate-800 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-50">
        <button onClick={() => setActiveTab('camera')} className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold ${activeTab === 'camera' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 bg-slate-900'}`}><Camera size={19} /><span>Câmera</span></button>
        <button onClick={() => setActiveTab('galeria')} className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold ${activeTab === 'galeria' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 bg-slate-900'}`}><GalleryHorizontalEnd size={19} /><span>Registros ({evidences.length})</span></button>
        <button onClick={() => setActiveTab('relatorios')} className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold ${activeTab === 'relatorios' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 bg-slate-900'}`}><FileText size={19} /><span>Relatórios</span></button>
      </nav>

      {/* CANVAS OCULTO PARA COMPOSIÇÃO DE CARIMBO EM ALTA DEFINIÇÃO */}
      <canvas ref={canvasRef} className="hidden" />


      {mobileInspectorOpen && activeTab === 'camera' && (
        <div className="lg:hidden fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex justify-end" onClick={() => setMobileInspectorOpen(false)}>
          <div className="relative h-full max-w-full" onClick={(event) => event.stopPropagation()}>
            <button
              onClick={() => setMobileInspectorOpen(false)}
              className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-slate-800 border border-slate-700 text-white flex items-center justify-center shadow-xl"
              aria-label="Fechar painel de dados"
            >
              <X size={18} />
            </button>
            <InspectorSidebar
              currentNiche={currentNiche}
              onSelectNiche={handleSelectNiche}
              coordinates={coordinates}
              gpsVerified={gpsVerified}
              onRequestGps={requestRealLocation}
              isLocating={isLocating}
              weather={weather}
              onUpdateWeather={setWeather}
              address={address}
              onUpdateAddress={(value) => { setAddress(value); updateCurrentProject({ address: value }); }}
              project={currentProject.name}
              onUpdateProject={(name) => updateCurrentProject({ name })}
              operator={operator}
              onUpdateOperator={setOperator}
              note={note}
              onUpdateNote={setNote}
              colorTheme={colorTheme}
              onUpdateColorTheme={setColorTheme}
              showMiniMap={showMiniMap}
              onToggleMiniMap={() => setShowMiniMap(!showMiniMap)}
              nicheStatus={nicheStatus}
              onUpdateNicheStatus={setNicheStatus}
              nicheTag1={nicheTag1}
              onUpdateNicheTag1={setNicheTag1}
              nicheTag2={nicheTag2}
              onUpdateNicheTag2={setNicheTag2}
            />
          </div>
        </div>
      )}

      {/* MODAL MODO ANTES & DEPOIS */}
      {isBeforeAfterOpen && (
        <BeforeAfterModal
          project={currentProject}
          onClose={() => setIsBeforeAfterOpen(false)}
        />
      )}

      {/* MODAL DO TEAMSPACE / PROJETOS */}
      {isTeamspaceOpen && (
        <TeamspaceModal
          projects={projects}
          currentProject={currentProject}
          onSelectProject={(proj) => {
            setCurrentProject(proj);
            setCurrentNiche(proj.defaultNiche);
            setAddress(proj.address);
          }}
          onCreateProject={handleCreateProject}
          cloudConnected={Boolean(cloudSession)}
          onClose={() => setIsTeamspaceOpen(false)}
        />
      )}

      {/* MODAL DE INTEGRIDADE DO REGISTRO */}
      {selectedCertEvidence && (
        <AuthCertModal
          evidence={selectedCertEvidence}
          onClose={() => setSelectedCertEvidence(null)}
        />
      )}

      {cloudModalOpen && (
        <CloudAuthModal
          session={cloudSession}
          configured={cloudConfigured}
          busy={cloudBusy}
          onSignIn={handleCloudSignIn}
          onRecover={requestPasswordRecovery}
          onSignOut={() => { void signOutCloud(cloudSession); setCloudSession(null); showToast('Sessão da nuvem encerrada.'); }}
          onRestore={handleRestoreCloud}
          onClose={() => setCloudModalOpen(false)}
        />
      )}

      {/* NOTIFICAÇÃO TOAST FLUTUANTE */}
      {toastMessage && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 border border-slate-700 text-white px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-semibold backdrop-blur-md animate-in fade-in duration-200">
          <Check size={16} className="text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
}
