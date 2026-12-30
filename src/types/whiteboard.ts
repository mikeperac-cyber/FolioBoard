export type ToolType =
  | 'select'
  | 'hand'
  | 'frame'
  | 'image'
  | 'connector'
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'sticky'
  | 'rect'
  | 'rounded'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'arrow'
  | 'text'
  | 'agent'
  | 'swimlane'
  | 'comment'
  | 'laser'
  | 'mindmap'
  | 'code'
  | 'embed'
  | 'stamp'
  | 'eyedropper';

export type ShapeKind =
  | 'rect'
  | 'rounded'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'arrow'
  | 'text';

export type AnchorSide = 'top' | 'right' | 'bottom' | 'left';

export type WidgetKind =
  | 'contrast-checker'
  | 'palette-generator'
  | 'type-scale'
  | 'spacing-tokens'
  | 'pomodoro-timer'
  | 'dot-voting'
  | 'aspect-ratio'
  | 'easing-preview'
  | 'microcopy-gen'
  | 'ai-codesigner'
  | 'device-artboards'
  | 'design-critique'
  | 'lesson-flashcard'
  | 'lesson-objectives'
  | 'meeting-agenda'
  | 'action-items'
  | 'confidence-meter'
  | 'math-formula';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface BaseElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  zIndex: number;
  rotation?: number;
  groupId?: string;
  locked?: boolean;
  opacity?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
  cornerRadius?: number;
  shadowPreset?: 'none' | 'soft' | 'elevated' | 'glow';
  createdBy?: string;
  updatedAt: number;
}

export interface PenElement extends BaseElement {
  type: 'pen';
  points: Point[];
  strokeWidth: number;
  isHighlighter?: boolean;
}

export interface StickyElement extends BaseElement {
  type: 'sticky';
  text: string;
  author?: string;
  fontSize?: number;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shape: ShapeKind;
  text?: string;
  strokeColor?: string;
  strokeWidth?: number;
  filled?: boolean;
}

export type ConnectorRouting = 'curved' | 'elbow' | 'straight';
export type ConnectorStartCap = 'none' | 'dot' | 'arrow';
export type ConnectorEndCap = 'arrow' | 'diamond' | 'dot' | 'none';

export interface ConnectorElement extends BaseElement {
  type: 'connector';
  fromId: string;
  toId: string;
  fromPort?: AnchorSide;
  toPort?: AnchorSide;
  label?: string;
  strokeWidth?: number;
  dashed?: boolean;
  animatedFlow?: boolean;
  routing?: ConnectorRouting;
  startCap?: ConnectorStartCap;
  endCap?: ConnectorEndCap;
  hotspotTrigger?: 'click' | 'primary-cta' | 'secondary-cta';
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  caption?: string;
}

export interface FrameElement extends BaseElement {
  type: 'frame';
  title: string;
  slideOrder: number;
  locked?: boolean;
}

export interface UIPreviewElement extends BaseElement {
  type: 'ui-preview';
  title: string;
  variant: 'onboarding' | 'checkout' | 'dashboard' | 'pricing';
  headline: string;
  subheadline: string;
  primaryCta: string;
  secondaryCta: string;
  codeSnippet: string;
}

export interface VoteOption {
  id: string;
  label: string;
  votes: number;
}

export interface WidgetElement extends BaseElement {
  type: 'widget';
  widgetKind: WidgetKind;
  data: Record<string, any>;
}

export interface AgentNodeElement extends BaseElement {
  type: 'agent-node';
  roleTitle: string;
  providerId: AIProviderId;
  model: string;
  systemInstruction: string;
  promptTemplate: string;
  outputMode: 'markdown' | 'visual' | 'stickies' | 'ui-card';
  status: 'idle' | 'running' | 'done' | 'error';
  lastOutput?: string;
  errorMessage?: string;
}

export interface SwimlaneElement extends BaseElement {
  type: 'swimlane';
  kind: 'kanban' | 'table';
  title: string;
  columns: string[];
  rows?: string[][];
}

export interface CommentReply {
  id: string;
  author: string;
  color: string;
  text: string;
  mentions: string[];
  audioDataUrl?: string;
  createdAt: number;
}

export interface CommentPinElement extends BaseElement {
  type: 'comment-pin';
  targetElementId?: string;
  resolved: boolean;
  reactions: Record<string, number>;
  thread: CommentReply[];
}

export type CodeLanguage = 'typescript' | 'python' | 'html' | 'sql' | 'json' | 'mermaid';

export type StampKind =
  | 'approved'
  | 'priority-p0'
  | 'question'
  | 'idea'
  | 'ship-it'
  | 'blocked'
  | 'perfect-100'
  | 'star'
  | 'fire'
  | 'heart';

export interface MindMapNodeElement extends BaseElement {
  type: 'mindmap';
  text: string;
  level: 0 | 1 | 2;
  collapsed?: boolean;
}

export interface CodeBlockElement extends BaseElement {
  type: 'code-block';
  title: string;
  language: CodeLanguage;
  code: string;
  theme?: 'dark' | 'light';
}

export interface EmbedCardElement extends BaseElement {
  type: 'embed-card';
  url: string;
  title: string;
  notes?: string;
  showIframe?: boolean;
}

export interface StampElement extends BaseElement {
  type: 'stamp';
  stampKind: StampKind;
  label?: string;
}

export type CanvasElement =
  | PenElement
  | StickyElement
  | ShapeElement
  | ConnectorElement
  | ImageElement
  | FrameElement
  | UIPreviewElement
  | WidgetElement
  | AgentNodeElement
  | SwimlaneElement
  | CommentPinElement
  | MindMapNodeElement
  | CodeBlockElement
  | EmbedCardElement
  | StampElement;

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface UserProfile {
  peerId: string;
  name: string;
  color: string;
}

export interface RemotePeer {
  peerId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  chatText?: string;
  selectedIds?: string[];
  viewport?: Viewport;
  isSimulated?: boolean;
  lastSeen: number;
}

export type FeatureSettingKey =
  | 'hardwareAcceleration'
  | 'reducedMotion'
  | 'strokeSimplification'
  | 'viewportCulling'
  | 'fpsOverlay'
  | 'darkMode'
  | 'canvasGrid'
  | 'glassmorphism'
  | 'sketchyHandDrawn'
  | 'dropShadows'
  | 'snapToGrid'
  | 'smartAlignmentGuides'
  | 'autoToolReset'
  | 'wheelZoomWithoutCtrl'
  | 'lockAspectByDefault'
  | 'singleKeyShortcuts'
  | 'showOwnNamedCursor'
  | 'showCollaboratorCursors'
  | 'cursorChatBubbles'
  | 'showMinimap'
  | 'autoSaveLocal';

export type FeatureSettings = Record<FeatureSettingKey, boolean>;

export type SettingCategory = 'Performance' | 'Style' | 'Control' | 'Collaboration';

export interface FeatureToggleDefinition {
  key: FeatureSettingKey;
  label: string;
  description: string;
  category: SettingCategory;
  defaultValue: boolean;
  badge?: string;
}

export type AIProviderId =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'xai'
  | 'mistral'
  | 'deepseek'
  | 'groq'
  | 'cohere'
  | 'perplexity'
  | 'together'
  | 'fireworks'
  | 'openrouter'
  | 'huggingface'
  | 'replicate'
  | 'cerebras'
  | 'sambanova'
  | 'ai21'
  | 'nvidia'
  | 'cloudflare'
  | 'github-models'
  | 'azure'
  | 'qwen'
  | 'novita'
  | 'ollama'
  | 'lmstudio';

export interface AIProviderDefinition {
  id: AIProviderId;
  name: string;
  tagline: string;
  accentColor: string;
  baseUrl: string;
  defaultModel: string;
  models: string[];
  keyPlaceholder: string;
  keyPrefix?: string;
  protocol: 'openai-compat' | 'anthropic' | 'gemini' | 'ollama';
  docsUrl: string;
}

export interface AIProviderUserConfig {
  apiKey: string;
  model: string;
  customEndpoint?: string;
  enabled: boolean;
  verifiedAt?: number;
}

export type AIProvidersVault = Record<AIProviderId, AIProviderUserConfig>;

export interface AIAuthSession {
  userId: string;
  displayName: string;
  email?: string;
  providerBadge: string;
  method: 'managed-session' | 'openrouter-pkce' | 'google-oauth';
  accessToken: string;
  creditsRemaining?: number;
  signedInAt: number;
  expiresAt?: number;
}

export interface BoardTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  accent: string;
  previewBadges: string[];
  buildElements: () => CanvasElement[];
}

export interface AlignmentGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actionSummary?: string;
  suggestedNotes?: string[];
  timestamp: number;
}

export interface WorkspaceFolder {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface BoardSnapshot {
  id: string;
  label: string;
  createdAt: number;
  author: string;
  elementCount: number;
  elements?: CanvasElement[];
}

export interface WorkspaceBoardMeta {
  id: string;
  roomId: string;
  title: string;
  folderId: string | null;
  updatedAt: number;
  elementCount: number;
  accentColor: string;
  previewSvg?: string;
  snapshots: BoardSnapshot[];
}

export interface TimelineKeyframe {
  id: string;
  label: string;
  timestamp: number;
  elements: CanvasElement[];
}

export interface CanvasBranch {
  id: string;
  name: string;
  parentBranchId: string | null;
  baseKeyframeId: string;
  createdAt: number;
  headElements: CanvasElement[];
}

export interface BranchDiffSummary {
  addedIds: string[];
  modifiedIds: string[];
  removedIds: string[];
}

export type StudioThemeId =
  | 'alabaster'
  | 'obsidian'
  | 'blueprint'
  | 'parchment'
  | 'sage'
  | 'midnight'
  | 'nordic'
  | 'champagne';

export type CanvasGridPattern = 'dots' | 'graph' | 'isometric' | 'ruled' | 'blank';
export type DockPosition = 'bottom' | 'left';
export type DockDensity = 'comfortable' | 'compact';

export interface CameraBookmark {
  id: string;
  name: string;
  viewport: Viewport;
  createdAt: number;
}

export interface CustomColorPalette {
  id: string;
  name: string;
  colors: string[];
}

export interface CopiedElementStyle {
  color: string;
  strokeWidth?: number;
  filled?: boolean;
  opacity?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
  cornerRadius?: number;
  shadowPreset?: 'none' | 'soft' | 'elevated' | 'glow';
  routing?: ConnectorRouting;
}

export interface StudioCustomizationConfig {
  themeId: StudioThemeId;
  accentColor: string;
  gridPattern: CanvasGridPattern;
  gridSpacing: 16 | 24 | 32 | 48;
  gridOpacity: number;
  showRulers: boolean;
  dockPosition: DockPosition;
  dockDensity: DockDensity;
  pinnedTools: ToolType[];
  zenMode: boolean;
  soloMode: boolean;
  customPalettes: CustomColorPalette[];
  bookmarks: CameraBookmark[];
}
