export interface TokenCheckResult {
  name: string;
  ratio: number;
  min: number;
  pass: boolean;
  reason?: string;
}

export interface ComponentRegressionViolation {
  file: string;
  line: number;
  tag: string;
  match: string;
}

export function contrastRatio(c1: string | number[], c2: string | number[]): number;
export function parseCssTokens(cssContent: string): {
  light: Record<string, string>;
  dark: Record<string, string>;
};
export function auditTokens(cssContent: string): TokenCheckResult[];
export function auditComponentRegressions(componentsDir: string): ComponentRegressionViolation[];
