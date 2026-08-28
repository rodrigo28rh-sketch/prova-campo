export type IndustryNiche = 
  | 'obra'
  | 'vistoria'
  | 'ponto'
  | 'entrega'
  | 'tecnico'
  | 'seguranca'
  | 'varejo';

export type StampColor = 'laranja' | 'azul' | 'verde' | 'amarelo' | 'vermelho' | 'grafite';
export type CaptureSource = 'camera' | 'imported' | 'demo';

export interface WeatherData {
  condition: 'Ensolarado' | 'Parcialmente Nublado' | 'Chuvoso' | 'Nublado' | 'Não informado';
  temp: number | null;
  humidity: number | null;
  windSpeed: number | null;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number;
  formattedDms: string;
  formattedDec: string;
  heading: number | null;
}

export interface CapturedEvidence {
  id: string;
  url: string;
  originalUrl?: string;
  timestamp: string;
  dateFormatted: string;
  timeFormatted: string;
  niche: IndustryNiche;
  project: string;
  address: string;
  coordinates: Coordinates;
  weather: WeatherData;
  operatorName: string;
  operatorRole: string;
  note: string;
  hashSha256: string;
  originalHashSha256?: string;
  stampedHashSha256?: string;
  manifestHashSha256?: string;
  integrityVersion?: '2' | '3';
  captureSource?: CaptureSource;
  gpsVerified?: boolean;
  gpsCapturedAt?: string | null;
  timeSource?: 'device';
  integrityStatus?: 'local-sha256' | 'legacy-demo';
  previousManifestHashSha256?: string | null;
  archivedAt?: string;
  cloudProjectId?: string;
  cloudOriginalPath?: string;
  cloudStampedPath?: string;
  archiveReason?: string;
  serverAttestation?: {
    status: 'pending' | 'verified' | 'failed';
    signedAt?: string;
    signer?: string;
    signature?: string;
  };
  nicheMetadata: {
    workStage?: string;
    creaNumber?: string;
    levelQuota?: string;
    inspectionStatus?: 'CONFORME' | 'NÃO CONFORME' | 'RESSALVA / AVARIA';
    itemNumber?: string;
    assetIdentifier?: string;
    clockType?: 'ENTRADA' | 'INTERVALO - SAÍDA' | 'INTERVALO - RETORNO' | 'SAÍDA';
    employeeId?: string;
    geofenceStatus?: string;
    invoiceNumber?: string;
    recipientName?: string;
    vehiclePlate?: string;
    serviceOrder?: string;
    serviceStage?: 'ANTES' | 'DURANTE' | 'CONCLUÍDO (DEPOIS)';
    patrolCheckpoint?: string;
    shift?: string;
    storeName?: string;
    shelfShare?: string;
  };
}

export interface ProjectWorkspace {
  id: string;
  cloudId?: string;
  name: string;
  code: string;
  defaultNiche: IndustryNiche;
  client: string;
  address: string;
  leadEngineer: string;
  memberCount: number;
  totalEvidences: number;
}
