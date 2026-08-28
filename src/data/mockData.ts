import { CapturedEvidence, IndustryNiche, ProjectWorkspace, WeatherData } from '../types';

export const INITIAL_PROJECTS: ProjectWorkspace[] = [
  {
    id: 'proj-r7-1',
    name: 'Projeto de Campo',
    code: 'R7-CAMPO-001',
    defaultNiche: 'obra',
    client: 'Configurar cliente',
    address: '',
    leadEngineer: 'Configurar responsável técnico',
    memberCount: 1,
    totalEvidences: 0,
  },
];

export const INITIAL_WEATHER: WeatherData = {
  condition: 'Não informado',
  temp: null,
  humidity: null,
  windSpeed: null,
};

export const NICHE_CONFIGS: Record<IndustryNiche, {
  label: string;
  shortDesc: string;
  badgeColor: string;
  iconName: string;
  defaultStageLabel: string;
  defaultStages: string[];
}> = {
  obra: {
    label: 'Diário de Obra (RDO)',
    shortDesc: 'Avanço de obra, concretagem, fundações e laudos técnicos',
    badgeColor: '#f59e0b',
    iconName: 'HardHat',
    defaultStageLabel: 'Etapa Construtiva',
    defaultStages: ['Concretagem de Laje', 'Armação e Ferragem', 'Alvenaria Estrutural', 'Instalações Hidráulicas', 'Acabamento e Revestimento'],
  },
  vistoria: {
    label: 'Vistoria & Laudo Pericial',
    shortDesc: 'Inspeção predial, entrega de chaves, sinistros e vistorias veiculares',
    badgeColor: '#3b82f6',
    iconName: 'ClipboardCheck',
    defaultStageLabel: 'Status de Conformidade',
    defaultStages: ['CONFORME', 'RESSALVA / AVARIA', 'NÃO CONFORME'],
  },
  ponto: {
    label: 'Registro de Ponto Móvel',
    shortDesc: 'Registro de presença em campo; uso como REP-P exige implantação específica conforme requisitos legais aplicáveis',
    badgeColor: '#10b981',
    iconName: 'ClockCheck',
    defaultStageLabel: 'Tipo de Batida',
    defaultStages: ['ENTRADA', 'INTERVALO - SAÍDA', 'INTERVALO - RETORNO', 'SAÍDA'],
  },
  entrega: {
    label: 'Entregas & Logística (POD)',
    shortDesc: 'Comprovante fotográfico com endereço, NF-e e recebedor',
    badgeColor: '#8b5cf6',
    iconName: 'Truck',
    defaultStageLabel: 'Status da Entrega',
    defaultStages: ['Entregue com Sucesso', 'Portaria Recebeu', 'Ausente / Reagendado'],
  },
  tecnico: {
    label: 'Técnicos & Antes/Depois',
    shortDesc: 'Ordens de serviço com fotos comparativas de antes e depois',
    badgeColor: '#06b6d4',
    iconName: 'Wrench',
    defaultStageLabel: 'Etapa do Reparo',
    defaultStages: ['ANTES DO REPARO', 'DURANTE EXECUÇÃO', 'CONCLUÍDO (DEPOIS)'],
  },
  seguranca: {
    label: 'Segurança & Rondas',
    shortDesc: 'Patrulhas patrimoniais com QR/GPS para vigilantes',
    badgeColor: '#ef4444',
    iconName: 'Shield',
    defaultStageLabel: 'Ponto de Ronda',
    defaultStages: ['Ponto 01 - Portaria Principal', 'Ponto 04 - Estacionamento Subsolo', 'Ponto 08 - Perímetro Sul'],
  },
  varejo: {
    label: 'Varejo & Trade Marketing',
    shortDesc: 'Auditoria de gôndola, ruptura, precificação e share no PDV',
    badgeColor: '#ec4899',
    iconName: 'Store',
    defaultStageLabel: 'Auditoria no PDV',
    defaultStages: ['Frente de Gôndola', 'Ponto Extra / Ponta de Ilha', 'Ruptura Detectada'],
  },
};

export const INITIAL_EVIDENCES: CapturedEvidence[] = [];
