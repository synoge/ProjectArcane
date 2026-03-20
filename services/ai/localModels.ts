import { HardwareProfile, LocalModelInstallRecord, LocalModelManifest } from '../../types';
import { invokeDesktopCommand, isDesktopRuntime } from '../desktopRuntime';

export const localModelCatalog: LocalModelManifest[] = [
  {
    id: 'llama-3.2-3b-q4',
    family: 'Llama 3.2',
    fileName: 'Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    quantization: 'Q4_K_M',
    minRamGb: 8,
    diskSizeGb: 3,
    recommendedTasks: ['symbiont_chat', 'inspiration'],
    summary: 'Lightweight chat model for cheap mode and always-on local assistance.',
    recommendedProfile: 'lightweight_chat',
    download: {
      url: 'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf?download=true',
      sha256: '6c1a2b41161032677be168d354123594c0e6e67d2b9227c84f296ad037c728ff',
    },
  },
  {
    id: 'mistral-7b-q4',
    family: 'Mistral',
    fileName: 'mistral-7b-instruct-v0.3-q4_k_m.gguf',
    quantization: 'Q4_K_M',
    minRamGb: 12,
    diskSizeGb: 5,
    recommendedTasks: ['manuscript_continue', 'manuscript_edit', 'style_analysis'],
    summary: 'Balanced local model for drafting, rewrites, and stylistic assistance.',
    recommendedProfile: 'long_form_rewrite',
    download: {
      url: 'https://huggingface.co/charlesthefool/Mistral-7B-Instruct-v0.3-Q4_K_M-GGUF/resolve/main/mistral-7b-instruct-v0.3-q4_k_m.gguf?download=true',
      sha256: '45a7f6ef7ec04f00ff9939f5aa96303f4af1671c62267fc3fc88ef470e2c46d1',
    },
  },
  {
    id: 'qwen-2.5-7b-q5',
    family: 'Qwen 2.5',
    fileName: 'Qwen2.5-7B-Instruct-Q5_K_M.gguf',
    quantization: 'Q5_K_M',
    minRamGb: 16,
    diskSizeGb: 6,
    recommendedTasks: ['story_import', 'plot_tree', 'storyline_extract'],
    summary: 'Higher-accuracy local model for structured extraction and planning tasks.',
    recommendedProfile: 'structured_extraction',
    download: {
      url: 'https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q5_K_M.gguf?download=true',
      sha256: '2e998d7e181c8756c5ffc55231b9ee1cdc9d3acec4245d6e27d32bd8e738c474',
    },
  }
];

const browserHardwareProfile = (): HardwareProfile => {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const ramGb = nav.deviceMemory ?? 8;

  return {
    os: navigator.platform || 'unknown',
    arch: navigator.userAgent.includes('ARM') ? 'arm64' : 'x64',
    ramGb,
    gpuPresent: false,
    accelerationBackends: ['cpu'],
  };
};

const normalizeDesktopHardwareProfile = (profile: any): HardwareProfile => ({
  os: profile?.os || browserHardwareProfile().os,
  arch: profile?.arch || browserHardwareProfile().arch,
  ramGb: Number(profile?.ramGb || profile?.ram_gb || browserHardwareProfile().ramGb),
  gpuPresent: Boolean(profile?.gpuPresent ?? profile?.gpu_present),
  vramGb: profile?.vramGb ?? profile?.vram_gb,
  accelerationBackends: Array.isArray(profile?.accelerationBackends)
    ? profile.accelerationBackends
    : Array.isArray(profile?.acceleration_backends)
      ? profile.acceleration_backends
      : ['cpu'],
});

const normalizeInstallRecord = (record: any, source: 'browser' | 'desktop'): LocalModelInstallRecord => ({
  id: record?.id || 'unknown-model',
  status: record?.status === 'installed' ? 'installed' : 'queued',
  fileName: record?.fileName || record?.file_name,
  installedPath: record?.installedPath || record?.installed_path,
  updatedAt: record?.updatedAt || record?.updated_at,
  source,
});

export const detectHardwareProfile = (): HardwareProfile => browserHardwareProfile();

export const getHardwareProfile = async (): Promise<HardwareProfile> => {
  if (!isDesktopRuntime()) {
    return browserHardwareProfile();
  }

  try {
    const profile = await invokeDesktopCommand<HardwareProfile>('detect_hardware_profile');
    return normalizeDesktopHardwareProfile(profile);
  } catch {
    return browserHardwareProfile();
  }
};

export const listLocalModelInstalls = async (): Promise<LocalModelInstallRecord[]> => {
  if (!isDesktopRuntime()) {
    return [];
  }

  try {
    const installs = await invokeDesktopCommand<any[]>('list_local_model_installs');
    return installs.map(item => normalizeInstallRecord(item, 'desktop'));
  } catch {
    return [];
  }
};

export const installLocalModel = async (model: LocalModelManifest): Promise<LocalModelInstallRecord> => {
  if (!isDesktopRuntime()) {
    return {
      id: model.id,
      status: 'queued',
      fileName: model.fileName,
      updatedAt: new Date().toISOString(),
      source: 'browser',
    };
  }

  const record = await invokeDesktopCommand<any>('install_local_model', {
    modelId: model.id,
    fileName: model.fileName,
    downloadUrl: model.download?.url,
    sha256: model.download?.sha256,
  });
  return normalizeInstallRecord(record, 'desktop');
};

export const removeLocalModelInstall = async (modelId: string): Promise<LocalModelInstallRecord> => {
  if (!isDesktopRuntime()) {
    return {
      id: modelId,
      status: 'queued',
      updatedAt: new Date().toISOString(),
      source: 'browser',
    };
  }

  const record = await invokeDesktopCommand<any>('remove_local_model', { modelId });
  return normalizeInstallRecord(record, 'desktop');
};

export const recommendLocalModels = (hardwareProfile: HardwareProfile): LocalModelManifest[] =>
  localModelCatalog
    .filter(model => hardwareProfile.ramGb >= model.minRamGb)
    .sort((left, right) => left.minRamGb - right.minRamGb || left.diskSizeGb - right.diskSizeGb);
