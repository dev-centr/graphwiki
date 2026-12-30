/**
 * Classic Vector 2022 UI Skin metadata & token preset.
 * Enables GraphWiki instances (including convergence with MediaWiki Vector 2022
 * frontends like antora-supplemental/antora-wiki) to expose skin switching as a
 * first-class Config Digest option.
 */
export interface ClassicSkinDescriptor {
  id: "classic";
  label: string;
  description: string;
  cssVariables: Record<string, string>;
}

export const CLASSIC_VECTOR_SKIN: ClassicSkinDescriptor = {
  id: "classic",
  label: "Classic Vector (2022)",
  description: "Dense encyclopedic layout inspired by MediaWiki Vector 2022 — familiar to long-form wiki editors and compatible with Antora hybrid shells.",
  cssVariables: {
    "--surface-primary": "#f8f9fa",
    "--surface-muted": "#eaecf0",
    "--surface-elevated": "#ffffff",
    "--surface-subtle": "#e0e3e7",
    "--ink-primary": "#202122",
    "--ink-secondary": "#54595d",
    "--ink-muted": "#72777d",
    "--border-subtle": "#c8ccd1",
    "--border-strong": "#a2a9b1",
    "--radius-panel": "0.25rem",
    "--radius-card": "0.25rem",
    "--radius-control": "0.1875rem",
  },
};
