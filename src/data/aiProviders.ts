import type {
  AIAuthSession,
  AIProviderDefinition,
  AIProviderId,
  AIProvidersVault,
} from '../types/whiteboard';
import { callSignedInAISession } from '../services/aiAuth';

export const LOCAL_ZERO_KEY_PROVIDERS: ReadonlySet<AIProviderId> = new Set([
  'ollama',
  'lmstudio',
]);

export function isProviderReady(
  providerId: AIProviderId,
  vault: AIProvidersVault
): boolean {
  return (
    LOCAL_ZERO_KEY_PROVIDERS.has(providerId) ||
    Boolean(vault[providerId]?.apiKey?.trim())
  );
}

export const AI_PROVIDERS: AIProviderDefinition[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    tagline: 'GPT-4.1, GPT-4o & o-series visual studio reasoning',
    accentColor: '#10a37f',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    defaultModel: 'gpt-4.1',
    models: ['gpt-4.1', 'gpt-4o', 'gpt-4o-mini', 'o3-mini', 'o4-mini'],
    keyPlaceholder: 'sk-proj-...',
    keyPrefix: 'sk-',
    protocol: 'openai-compat',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    tagline: 'Claude 4 & 3.7 Sonnet visual & UX architecture',
    accentColor: '#d97757',
    baseUrl: 'https://api.anthropic.com/v1/messages',
    defaultModel: 'claude-sonnet-4-20250514',
    models: [
      'claude-sonnet-4-20250514',
      'claude-3-7-sonnet-latest',
      'claude-3-5-haiku-latest',
      'claude-opus-4-20250514',
    ],
    keyPlaceholder: 'sk-ant-api03-...',
    keyPrefix: 'sk-ant-',
    protocol: 'anthropic',
    docsUrl: 'https://console.anthropic.com/settings/keys',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    tagline: 'Gemini 2.5 Pro & Flash multimodal spatial synthesis',
    accentColor: '#4285f4',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
    defaultModel: 'gemini-2.5-pro',
    models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'],
    keyPlaceholder: 'AIzaSy...',
    keyPrefix: 'AIza',
    protocol: 'gemini',
    docsUrl: 'https://aistudio.google.com/app/apikey',
  },
  {
    id: 'xai',
    name: 'xAI Grok',
    tagline: 'Grok 3 rapid visual diagramming & critique',
    accentColor: '#18181b',
    baseUrl: 'https://api.x.ai/v1/chat/completions',
    defaultModel: 'grok-3-latest',
    models: ['grok-3-latest', 'grok-3-mini-latest', 'grok-2-vision-latest'],
    keyPlaceholder: 'xai-...',
    keyPrefix: 'xai-',
    protocol: 'openai-compat',
    docsUrl: 'https://console.x.ai/',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    tagline: 'Mistral Large, Codestral & Pixtral visual frontier',
    accentColor: '#f97316',
    baseUrl: 'https://api.mistral.ai/v1/chat/completions',
    defaultModel: 'mistral-large-latest',
    models: [
      'mistral-large-latest',
      'codestral-latest',
      'pixtral-large-latest',
      'mistral-small-latest',
    ],
    keyPlaceholder: 'mis_...',
    protocol: 'openai-compat',
    docsUrl: 'https://console.mistral.ai/api-keys/',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    tagline: 'DeepSeek V3 & R1 deep system & diagram synthesis',
    accentColor: '#3b82f6',
    baseUrl: 'https://api.deepseek.com/chat/completions',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner', 'deepseek-coder'],
    keyPlaceholder: 'sk-...',
    keyPrefix: 'sk-',
    protocol: 'openai-compat',
    docsUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    id: 'groq',
    name: 'Groq',
    tagline: 'Ultra-low-latency LPU instant visual co-creation',
    accentColor: '#f55036',
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'llama-3.3-70b-versatile',
    models: [
      'llama-3.3-70b-versatile',
      'deepseek-r1-distill-llama-70b',
      'qwen-qwq-32b',
      'llama-3.1-8b-instant',
    ],
    keyPlaceholder: 'gsk_...',
    keyPrefix: 'gsk_',
    protocol: 'openai-compat',
    docsUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'cohere',
    name: 'Cohere',
    tagline: 'Command A & R+ enterprise architecture & copy',
    accentColor: '#39594d',
    baseUrl: 'https://api.cohere.com/compatibility/v1/chat/completions',
    defaultModel: 'command-a-03-2025',
    models: ['command-a-03-2025', 'command-r-plus-08-2024', 'command-r-08-2024'],
    keyPlaceholder: 'co-...',
    protocol: 'openai-compat',
    docsUrl: 'https://dashboard.cohere.com/api-keys',
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    tagline: 'Sonar web-grounded research & market visuals',
    accentColor: '#20808d',
    baseUrl: 'https://api.perplexity.ai/chat/completions',
    defaultModel: 'sonar-pro',
    models: ['sonar-pro', 'sonar-reasoning-pro', 'sonar'],
    keyPlaceholder: 'pplx-...',
    keyPrefix: 'pplx-',
    protocol: 'openai-compat',
    docsUrl: 'https://www.perplexity.ai/settings/api',
  },
  {
    id: 'together',
    name: 'Together AI',
    tagline: 'Open-weights cluster for Llama, DeepSeek & Qwen',
    accentColor: '#0f6fff',
    baseUrl: 'https://api.together.xyz/v1/chat/completions',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    models: [
      'meta-llama/Llama-3.3-70B-Instruct-Turbo',
      'Qwen/Qwen2.5-72B-Instruct-Turbo',
      'deepseek-ai/DeepSeek-V3',
      'deepseek-ai/DeepSeek-R1',
    ],
    keyPlaceholder: 'tgp_v1_...',
    protocol: 'openai-compat',
    docsUrl: 'https://api.together.ai/settings/api-keys',
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    tagline: 'Sub-second FireAttention structured JSON visuals',
    accentColor: '#7c3aed',
    baseUrl: 'https://api.fireworks.ai/inference/v1/chat/completions',
    defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct',
    models: [
      'accounts/fireworks/models/llama-v3p3-70b-instruct',
      'accounts/fireworks/models/deepseek-v3',
      'accounts/fireworks/models/qwen2p5-72b-instruct',
    ],
    keyPlaceholder: 'fw_...',
    keyPrefix: 'fw_',
    protocol: 'openai-compat',
    docsUrl: 'https://fireworks.ai/account/api-keys',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    tagline: 'Unified gateway across 300+ frontier models',
    accentColor: '#6366f1',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'anthropic/claude-3.7-sonnet',
    models: [
      'anthropic/claude-3.7-sonnet',
      'openai/gpt-4.1',
      'openai/gpt-4o-mini',
      'google/gemini-2.5-pro',
      'deepseek/deepseek-r1',
    ],
    keyPlaceholder: 'sk-or-v1-...',
    keyPrefix: 'sk-or-',
    protocol: 'openai-compat',
    docsUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    tagline: 'Serverless Inference Router for open-source models',
    accentColor: '#eab308',
    baseUrl: 'https://router.huggingface.co/v1/chat/completions',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    models: [
      'Qwen/Qwen2.5-72B-Instruct',
      'meta-llama/Llama-3.3-70B-Instruct',
      'Qwen/Qwen2.5-Coder-32B-Instruct',
    ],
    keyPlaceholder: 'hf_...',
    keyPrefix: 'hf_',
    protocol: 'openai-compat',
    docsUrl: 'https://huggingface.co/settings/tokens',
  },
  {
    id: 'replicate',
    name: 'Replicate',
    tagline: 'Cloud predictions for creative & visual AI models',
    accentColor: '#ef4444',
    baseUrl: 'https://openai-proxy.replicate.com/v1/chat/completions',
    defaultModel: 'meta/meta-llama-3.1-405b-instruct',
    models: [
      'meta/meta-llama-3.1-405b-instruct',
      'meta/meta-llama-3-70b-instruct',
      'anthropic/claude-3.7-sonnet',
    ],
    keyPlaceholder: 'r8_...',
    keyPrefix: 'r8_',
    protocol: 'openai-compat',
    docsUrl: 'https://replicate.com/account/api-tokens',
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    tagline: 'Wafer-scale 2,000+ tok/s instant diagram synthesis',
    accentColor: '#ec4899',
    baseUrl: 'https://api.cerebras.ai/v1/chat/completions',
    defaultModel: 'llama-3.3-70b',
    models: ['llama-3.3-70b', 'llama3.1-8b', 'qwen-3-32b'],
    keyPlaceholder: 'csk-...',
    keyPrefix: 'csk-',
    protocol: 'openai-compat',
    docsUrl: 'https://cloud.cerebras.ai/',
  },
  {
    id: 'sambanova',
    name: 'SambaNova',
    tagline: 'RDU-accelerated full-precision Llama & DeepSeek',
    accentColor: '#ea580c',
    baseUrl: 'https://api.sambanova.ai/v1/chat/completions',
    defaultModel: 'Meta-Llama-3.3-70B-Instruct',
    models: [
      'Meta-Llama-3.3-70B-Instruct',
      'DeepSeek-R1',
      'DeepSeek-R1-Distill-Llama-70B',
      'Qwen2.5-72B-Instruct',
    ],
    keyPlaceholder: 'snova-...',
    protocol: 'openai-compat',
    docsUrl: 'https://cloud.sambanova.ai/apis',
  },
  {
    id: 'ai21',
    name: 'AI21 Labs',
    tagline: 'Jamba 1.6 hybrid SSM-Transformer long context',
    accentColor: '#8b5cf6',
    baseUrl: 'https://api.ai21.com/studio/v1/chat/completions',
    defaultModel: 'jamba-large-1.6',
    models: ['jamba-large-1.6', 'jamba-mini-1.6', 'jamba-1.5-large'],
    keyPlaceholder: 'ai21_...',
    protocol: 'openai-compat',
    docsUrl: 'https://studio.ai21.com/account/api-key',
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    tagline: 'Enterprise GPU NIM microservices catalog',
    accentColor: '#76b900',
    baseUrl: 'https://integrate.api.nvidia.com/v1/chat/completions',
    defaultModel: 'meta/llama-3.3-70b-instruct',
    models: [
      'meta/llama-3.3-70b-instruct',
      'nvidia/llama-3.1-nemotron-70b-instruct',
      'deepseek-ai/deepseek-r1',
    ],
    keyPlaceholder: 'nvapi-...',
    keyPrefix: 'nvapi-',
    protocol: 'openai-compat',
    docsUrl: 'https://build.nvidia.com/',
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare Workers AI',
    tagline: 'Global edge serverless GPU inference',
    accentColor: '#f6821f',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1/chat/completions',
    defaultModel: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    models: [
      '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      '@cf/qwen/qwen2.5-coder-32b-instruct',
      '@cf/meta/llama-3.1-8b-instruct',
    ],
    keyPlaceholder: 'cfut_...',
    protocol: 'openai-compat',
    docsUrl: 'https://dash.cloudflare.com/',
  },
  {
    id: 'github-models',
    name: 'GitHub Models',
    tagline: 'Frontier models powered by your GitHub token',
    accentColor: '#24292f',
    baseUrl: 'https://models.inference.ai.azure.com/chat/completions',
    defaultModel: 'gpt-4o',
    models: ['gpt-4o', 'gpt-4o-mini', 'DeepSeek-R1', 'Llama-3.3-70B-Instruct', 'Phi-4'],
    keyPlaceholder: 'github_pat_...',
    protocol: 'openai-compat',
    docsUrl: 'https://github.com/marketplace/models',
  },
  {
    id: 'azure',
    name: 'Azure AI Foundry',
    tagline: 'Enterprise-grade Microsoft Azure OpenAI & Foundry',
    accentColor: '#0078d4',
    baseUrl:
      'https://YOUR_RESOURCE.services.ai.azure.com/models/chat/completions?api-version=2024-05-01-preview',
    defaultModel: 'gpt-4.1',
    models: ['gpt-4.1', 'gpt-4o', 'o3-mini', 'DeepSeek-R1'],
    keyPlaceholder: 'az_...',
    protocol: 'openai-compat',
    docsUrl: 'https://ai.azure.com/',
  },
  {
    id: 'qwen',
    name: 'Alibaba Qwen',
    tagline: 'Qwen-Max, QwQ-32B & Coder via DashScope OpenAI API',
    accentColor: '#615ced',
    baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
    defaultModel: 'qwen-max',
    models: ['qwen-max', 'qwen-plus', 'qwq-32b', 'qwen2.5-coder-32b-instruct'],
    keyPlaceholder: 'sk-...',
    keyPrefix: 'sk-',
    protocol: 'openai-compat',
    docsUrl: 'https://modelstudio.console.alibabacloud.com/',
  },
  {
    id: 'novita',
    name: 'Novita AI',
    tagline: 'High-throughput DeepSeek, Llama & Qwen cloud API',
    accentColor: '#14b8a6',
    baseUrl: 'https://api.novita.ai/v3/openai/chat/completions',
    defaultModel: 'deepseek/deepseek-v3',
    models: [
      'deepseek/deepseek-v3',
      'deepseek/deepseek-r1',
      'meta-llama/llama-3.3-70b-instruct',
      'qwen/qwen-2.5-72b-instruct',
    ],
    keyPlaceholder: 'nvta-...',
    protocol: 'openai-compat',
    docsUrl: 'https://novita.ai/settings/key-management',
  },
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    tagline: 'Private zero-cloud local models on localhost:11434',
    accentColor: '#0ea5e9',
    baseUrl: 'http://localhost:11434/v1/chat/completions',
    defaultModel: 'llama3.2',
    models: ['llama3.2', 'qwen2.5-coder', 'deepseek-r1:14b', 'gemma3'],
    keyPlaceholder: 'local-ollama (no key needed)',
    protocol: 'ollama',
    docsUrl: 'https://ollama.com/',
  },
  {
    id: 'lmstudio',
    name: 'LM Studio (Local)',
    tagline: 'Local desktop GGUF inference server on localhost:1234',
    accentColor: '#a855f7',
    baseUrl: 'http://localhost:1234/v1/chat/completions',
    defaultModel: 'qwen2.5-7b-instruct',
    models: [
      'qwen2.5-7b-instruct',
      'llama-3.2-3b-instruct',
      'deepseek-r1-distill-qwen-7b',
      'gemma-3-12b-it',
    ],
    keyPlaceholder: 'lm-studio (no key needed)',
    protocol: 'ollama',
    docsUrl: 'https://lmstudio.ai/',
  },
];

export function createInitialAIVault(): AIProvidersVault {
  const vault = {} as AIProvidersVault;
  for (const p of AI_PROVIDERS) {
    vault[p.id] = {
      apiKey: '',
      model: p.defaultModel,
      customEndpoint: p.baseUrl,
      enabled: p.id === 'openai',
    };
  }
  return vault;
}

export function validateProviderKeyFormat(
  providerId: AIProviderId,
  key: string
): { valid: boolean; reason: string } {
  const def = AI_PROVIDERS.find((p) => p.id === providerId);
  if (!def) return { valid: false, reason: 'Unknown provider' };
  if (LOCAL_ZERO_KEY_PROVIDERS.has(providerId)) {
    return { valid: true, reason: `Local ${def.name} endpoint ready (no cloud key required)` };
  }
  const trimmed = key.trim();
  if (trimmed.length < 8) {
    return { valid: false, reason: 'Key appears too short (minimum 8 characters)' };
  }
  if (def.keyPrefix && !trimmed.startsWith(def.keyPrefix)) {
    return {
      valid: true,
      reason: `Saved (note: standard ${def.name} keys usually start with "${def.keyPrefix}")`,
    };
  }
  return { valid: true, reason: `Valid ${def.name} key format` };
}

function buildLocalDesignFallback(prompt: string): string[] {
  const clean = prompt.trim() || 'Modern mobile onboarding flow';
  return [
    `Core Goal: Clarify primary user intent for "${clean.slice(0, 42)}" in < 5 seconds`,
    `Friction Audit: Eliminate redundant sign-up fields & surface progressive disclosure`,
    `Visual Hierarchy: Pair high-contrast CTA (#6366f1) with generous 24pt breathing room`,
    `Delight Moment: Add tactile spring feedback (stiffness: 420, damping: 32) on completion`,
  ];
}

export async function generateDesignStickies(
  prompt: string,
  providerId: AIProviderId,
  vault: AIProvidersVault,
  authSession?: AIAuthSession | null,
  modelOverride?: string
): Promise<{ notes: string[]; source: 'live' | 'studio-fallback'; providerName: string }> {
  const def = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const cfg = vault[def.id];
  const chosenModel = modelOverride || cfg?.model || def.defaultModel;
  const key = cfg?.apiKey?.trim() || '';

  const systemInstruction =
    'You are a Principal Product Designer in a collaborative whiteboard. Given the topic, return ONLY a JSON array of 4 concise, actionable sticky-note strings (each under 110 characters). No markdown fences.';

  // 1. If user explicitly configured a key for the chosen provider (or chose local Ollama/LM Studio), call that provider & model directly
  const hasExplicitKey = Boolean(key) || LOCAL_ZERO_KEY_PROVIDERS.has(def.id);

  if (!hasExplicitKey && authSession) {
    const signedRes = await callSignedInAISession(
      authSession,
      systemInstruction,
      prompt,
      def.id,
      chosenModel
    );
    if (signedRes?.text) {
      const m = signedRes.text.match(/\[[\s\S]*\]/);
      if (m) {
        try {
          const parsed = JSON.parse(m[0]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return {
              notes: parsed.slice(0, 6).map((s) => String(s)),
              source: 'live',
              providerName: `${def.name} · ${chosenModel}`,
            };
          }
        } catch {}
      }
      return {
        notes: buildLocalDesignFallback(prompt),
        source: 'live',
        providerName: `${def.name} · ${chosenModel}`,
      };
    }
  }

  if (!hasExplicitKey) {
    return {
      notes: buildLocalDesignFallback(prompt),
      source: 'studio-fallback',
      providerName: `${def.name} · ${chosenModel}`,
    };
  }

  try {
    let rawText = '';

    if (def.protocol === 'gemini') {
      const endpoint = `${cfg?.customEndpoint || def.baseUrl}/${chosenModel}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemInstruction}\n\nTopic: ${prompt}` }] }],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (def.protocol === 'anthropic') {
      const res = await fetch(cfg?.customEndpoint || def.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: chosenModel,
          max_tokens: 350,
          system: systemInstruction,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      rawText = json?.content?.[0]?.text || '';
    } else {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (key) headers.Authorization = `Bearer ${key}`;
      const res = await fetch(cfg?.customEndpoint || def.baseUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: chosenModel,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: prompt },
          ],
          temperature: 0.7,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      rawText = json?.choices?.[0]?.message?.content || '';
    }

    const match = rawText.match(/\[[\s\S]*\]/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return {
          notes: parsed.slice(0, 6).map((s) => String(s)),
          source: 'live',
          providerName: `${def.name} · ${chosenModel}`,
        };
      }
    }
    throw new Error('Unparseable response');
  } catch {
    return {
      notes: buildLocalDesignFallback(prompt),
      source: 'studio-fallback',
      providerName: `${def.name} · ${chosenModel}`,
    };
  }
}
