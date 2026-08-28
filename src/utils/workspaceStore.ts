import { ProjectWorkspace } from '../types';
import { INITIAL_PROJECTS } from '../data/mockData';

const STORAGE_KEY = 'prova-campo-workspace-v1';

export interface WorkspaceState {
  projects: ProjectWorkspace[];
  currentProjectId: string;
  operator: string;
}

function defaultState(): WorkspaceState {
  return {
    projects: INITIAL_PROJECTS.map((project) => ({ ...project })),
    currentProjectId: INITIAL_PROJECTS[0].id,
    operator: '',
  };
}

export function loadWorkspaceState(): WorkspaceState {
  if (typeof window === 'undefined') return defaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    const projects = Array.isArray(parsed.projects) && parsed.projects.length > 0
      ? parsed.projects.filter((project): project is ProjectWorkspace => Boolean(project?.id && project?.name && project?.code))
      : defaultState().projects;
    const currentProjectId = projects.some((project) => project.id === parsed.currentProjectId)
      ? String(parsed.currentProjectId)
      : projects[0].id;
    return {
      projects,
      currentProjectId,
      operator: typeof parsed.operator === 'string' ? parsed.operator.slice(0, 120) : '',
    };
  } catch {
    return defaultState();
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  if (typeof window === 'undefined') return;
  const safe: WorkspaceState = {
    projects: state.projects.map((project) => ({
      ...project,
      name: project.name.slice(0, 160),
      code: project.code.slice(0, 60),
      client: project.client.slice(0, 160),
      address: project.address.slice(0, 240),
      leadEngineer: project.leadEngineer.slice(0, 160),
    })),
    currentProjectId: state.currentProjectId,
    operator: state.operator.slice(0, 120),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
}

export function createLocalProject(input: {
  name: string;
  code: string;
  client: string;
  address: string;
}): ProjectWorkspace {
  const now = Date.now();
  return {
    id: `local-${now}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(16)}`,
    name: input.name.trim().slice(0, 160) || 'Nova obra',
    code: input.code.trim().slice(0, 60) || `CAMPO-${String(now).slice(-6)}`,
    defaultNiche: 'obra',
    client: input.client.trim().slice(0, 160) || 'Não informado',
    address: input.address.trim().slice(0, 240),
    leadEngineer: 'Não informado',
    memberCount: 1,
    totalEvidences: 0,
  };
}
