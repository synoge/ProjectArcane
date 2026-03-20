import { AppConfig, Asset, ImageWorkflowProfile, PromptConfig } from '../../types';

const pollDelay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const normalizeEndpoint = (endpoint: string): string => endpoint.replace(/\/$/, '');

const buildPositivePrompt = (config: PromptConfig): string => {
    const promptBits = [
        config.prompt,
        config.theme,
        config.sceneDescription,
        config.backgroundPrompt,
        ...(config.artStyles || []),
        ...(config.artistStyles || []),
        ...(config.stylesAndMoods || []),
        ...(config.features || []),
        ...(config.races || []),
        ...(config.classes || []),
        ...(config.backgrounds || []),
        ...(config.lightingStyles || []),
    ].filter(Boolean);

    return promptBits.join(', ');
};

const aspectRatioToSize = (aspectRatio: string | undefined, profile: ImageWorkflowProfile): { width: number; height: number } => {
    if (profile === 'character_sheet') {
        return { width: 832, height: 1216 };
    }

    switch (aspectRatio) {
        case '16:9':
            return { width: 1216, height: 704 };
        case '9:16':
            return { width: 704, height: 1216 };
        case '4:3':
            return { width: 1152, height: 896 };
        case '3:4':
            return { width: 896, height: 1152 };
        default:
            return { width: 1024, height: 1024 };
    }
};

const inferWorkflowProfile = (config: PromptConfig, referenceAsset?: Asset | null): ImageWorkflowProfile => {
    if (referenceAsset) {
        return 'img2img_variation';
    }

    if (config.assetType === 'environment' || config.assetType === 'location') {
        return 'environment';
    }

    if (config.characterFraming === 'Concept Sheet') {
        return 'character_sheet';
    }

    return 'character_portrait';
};

const base64ToBlob = (base64: string, mimeType: string = 'image/png'): Blob => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
};

const uploadReferenceImage = async (endpoint: string, asset: Asset): Promise<string> => {
    const formData = new FormData();
    const filename = `${asset.id}.png`;
    const imageData = asset.base64.startsWith('data:')
        ? asset.base64.split(',')[1]
        : asset.base64;
    formData.append('image', base64ToBlob(imageData), filename);
    formData.append('overwrite', 'true');
    formData.append('type', 'input');

    const response = await fetch(`${endpoint}/upload/image`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        throw new Error(`Failed to upload reference image: ${response.statusText}`);
    }

    return filename;
};

const createTxt2ImgWorkflow = (promptConfig: PromptConfig, profile: ImageWorkflowProfile, checkpointName: string) => {
    const size = aspectRatioToSize(promptConfig.aspectRatio, profile);
    const steps = profile === 'environment' ? 28 : 24;
    const cfg = profile === 'character_sheet' ? 8.5 : 7.5;

    return {
        '1': {
            class_type: 'CheckpointLoaderSimple',
            inputs: {
                ckpt_name: checkpointName,
            },
        },
        '2': {
            class_type: 'CLIPTextEncode',
            inputs: {
                text: buildPositivePrompt(promptConfig),
                clip: ['1', 1],
            },
        },
        '3': {
            class_type: 'CLIPTextEncode',
            inputs: {
                text: promptConfig.negativePrompt || 'blurry, deformed, low quality, extra limbs',
                clip: ['1', 1],
            },
        },
        '4': {
            class_type: 'EmptyLatentImage',
            inputs: {
                width: size.width,
                height: size.height,
                batch_size: Math.max(1, promptConfig.numberOfImages || 1),
            },
        },
        '5': {
            class_type: 'KSampler',
            inputs: {
                seed: Math.floor(Math.random() * 1000000000),
                steps,
                cfg,
                sampler_name: 'euler',
                scheduler: 'normal',
                denoise: 1,
                model: ['1', 0],
                positive: ['2', 0],
                negative: ['3', 0],
                latent_image: ['4', 0],
            },
        },
        '6': {
            class_type: 'VAEDecode',
            inputs: {
                samples: ['5', 0],
                vae: ['1', 2],
            },
        },
        '7': {
            class_type: 'SaveImage',
            inputs: {
                filename_prefix: `archivane-${profile}`,
                images: ['6', 0],
            },
        },
    };
};

const createImg2ImgWorkflow = (promptConfig: PromptConfig, checkpointName: string, inputImageName: string) => ({
    '1': {
        class_type: 'CheckpointLoaderSimple',
        inputs: {
            ckpt_name: checkpointName,
        },
    },
    '2': {
        class_type: 'LoadImage',
        inputs: {
            image: inputImageName,
        },
    },
    '3': {
        class_type: 'VAEEncode',
        inputs: {
            pixels: ['2', 0],
            vae: ['1', 2],
        },
    },
    '4': {
        class_type: 'CLIPTextEncode',
        inputs: {
            text: buildPositivePrompt(promptConfig),
            clip: ['1', 1],
        },
    },
    '5': {
        class_type: 'CLIPTextEncode',
        inputs: {
            text: promptConfig.negativePrompt || 'blurry, distorted, low quality',
            clip: ['1', 1],
        },
    },
    '6': {
        class_type: 'KSampler',
        inputs: {
            seed: Math.floor(Math.random() * 1000000000),
            steps: 22,
            cfg: 7,
            sampler_name: 'euler',
            scheduler: 'normal',
            denoise: 0.55,
            model: ['1', 0],
            positive: ['4', 0],
            negative: ['5', 0],
            latent_image: ['3', 0],
        },
    },
    '7': {
        class_type: 'VAEDecode',
        inputs: {
            samples: ['6', 0],
            vae: ['1', 2],
        },
    },
    '8': {
        class_type: 'SaveImage',
        inputs: {
            filename_prefix: 'archivane-img2img',
            images: ['7', 0],
        },
    },
});

const fetchOutputImageBase64 = async (endpoint: string, image: { filename: string; subfolder?: string; type?: string }): Promise<string> => {
    const params = new URLSearchParams({
        filename: image.filename,
        subfolder: image.subfolder || '',
        type: image.type || 'output',
    });
    const response = await fetch(`${endpoint}/view?${params.toString()}`);
    if (!response.ok) {
        throw new Error(`Failed to fetch generated image: ${response.statusText}`);
    }

    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });

    return dataUrl.split(',')[1];
};

export const isLocalImageConfigured = (config: AppConfig): boolean =>
    config.imageProvider === 'comfyui-local'
    && Boolean(config.localImageConfig?.enabled)
    && Boolean(config.localImageConfig?.endpoint?.trim());

export const checkLocalImageProviderHealth = async (config: AppConfig): Promise<{ ok: boolean; message: string }> => {
    if (!isLocalImageConfigured(config)) {
        return {
            ok: false,
            message: 'Local image provider is not configured.',
        };
    }

    try {
        const response = await fetch(`${normalizeEndpoint(config.localImageConfig!.endpoint)}/system_stats`);
        if (!response.ok) {
            throw new Error(response.statusText);
        }
        return {
            ok: true,
            message: 'ComfyUI connection successful',
        };
    } catch (error) {
        return {
            ok: false,
            message: error instanceof Error ? error.message : 'ComfyUI health check failed',
        };
    }
};

export const generateLocalImage = async (
    config: AppConfig,
    promptConfig: PromptConfig,
    referenceAsset?: Asset | null,
): Promise<{ images: string[]; workflowProfile: ImageWorkflowProfile; providerId: string; modelLabel: string; sourceReferenceAssetIds?: string[] }> => {
    if (!isLocalImageConfigured(config)) {
        throw new Error('Local image generation is not set up. Configure a ComfyUI endpoint in Settings.');
    }

    const imageConfig = config.localImageConfig!;
    const endpoint = normalizeEndpoint(imageConfig.endpoint);
    const workflowProfile = inferWorkflowProfile(promptConfig, referenceAsset);

    if (!imageConfig.workflowProfiles.includes(workflowProfile)) {
        throw new Error(`The selected local image setup does not support ${workflowProfile.replace(/_/g, ' ')}.`);
    }

    const checkpointName = imageConfig.modelLabel?.trim();
    if (!checkpointName) {
        throw new Error('ComfyUI model label is missing. Set the checkpoint name in Settings.');
    }

    let workflow: Record<string, unknown>;
    if (workflowProfile === 'img2img_variation') {
        if (!referenceAsset) {
            throw new Error('Reference variation requires a reference asset.');
        }
        const inputImageName = await uploadReferenceImage(endpoint, referenceAsset);
        workflow = createImg2ImgWorkflow(promptConfig, checkpointName, inputImageName);
    } else {
        workflow = createTxt2ImgWorkflow(promptConfig, workflowProfile, checkpointName);
    }

    const promptResponse = await fetch(`${endpoint}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            client_id: `archivane-${Date.now()}`,
            prompt: workflow,
        }),
    });

    if (!promptResponse.ok) {
        throw new Error(`ComfyUI prompt failed: ${promptResponse.statusText}`);
    }

    const promptPayload = await promptResponse.json();
    const promptId = promptPayload.prompt_id as string | undefined;
    if (!promptId) {
        throw new Error('ComfyUI did not return a prompt id.');
    }

    for (let attempt = 0; attempt < 90; attempt += 1) {
        const historyResponse = await fetch(`${endpoint}/history/${promptId}`);
        if (!historyResponse.ok) {
            throw new Error(`ComfyUI history failed: ${historyResponse.statusText}`);
        }
        const history = await historyResponse.json();
        const promptHistory = history[promptId];
        const outputs = promptHistory?.outputs || {};
        const imageEntries = Object.values(outputs)
            .flatMap((node: any) => node?.images || []);

        if (imageEntries.length > 0) {
            const images = await Promise.all(imageEntries.map((image: any) => fetchOutputImageBase64(endpoint, image)));
            return {
                images,
                workflowProfile,
                providerId: 'local-comfyui',
                modelLabel: imageConfig.modelLabel,
                sourceReferenceAssetIds: referenceAsset ? [referenceAsset.id] : undefined,
            };
        }

        await pollDelay(1000);
    }

    throw new Error('ComfyUI timed out while generating the image.');
};
