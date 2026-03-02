// Figma Integration Service
// This service helps manage design tokens and components from Figma

export interface DesignToken {
  name: string;
  value: string;
  type: 'color' | 'spacing' | 'typography' | 'radius' | 'shadow';
  description?: string;
}

export interface FigmaComponent {
  id: string;
  name: string;
  description?: string;
  variants?: Record<string, any>;
}

export interface FigmaFileResponse {
  document: {
    children: FigmaNode[];
  };
}

export interface FigmaNode {
  id: string;
  name: string;
  type: string;
  children?: FigmaNode[];
  styles?: Record<string, any>;
  fills?: Array<{ type: string; color?: { r: number; g: number; b: number; a: number } }>;
  effects?: Array<any>;
  cornerRadius?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
}

export class FigmaService {
  private static figmaToken: string | null = null;
  private static fileKey: string | null = null;
  private static readonly API_BASE = 'https://api.figma.com/v1';

  static initialize(token: string, fileKey: string) {
    this.figmaToken = token;
    this.fileKey = fileKey;
  }

  // Check if service is initialized
  static isInitialized(): boolean {
    return !!(this.figmaToken && this.fileKey);
  }

  // Make authenticated request to Figma API with timeout
  private static async makeRequest(endpoint: string, timeout: number = 8000): Promise<any> {
    if (!this.figmaToken) {
      throw new Error('Figma token not set. Please initialize the service.');
    }

    // Create AbortController for proper request cancellation
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(`${this.API_BASE}${endpoint}`, {
        headers: {
          'X-Figma-Token': this.figmaToken,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Unknown error' }));
        throw new Error(`Figma API error: ${error.message || response.statusText}`);
      }

      return response.json();
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      if (error.name === 'AbortError' || error.message === 'Request timed out') {
        throw new Error('Request timed out. Please check your internet connection and try again.');
      }
      
      throw error;
    }
  }

  // Get file data from Figma
  static async getFile(): Promise<FigmaFileResponse> {
    if (!this.fileKey) {
      throw new Error('Figma file key not set. Please initialize the service.');
    }
    return this.makeRequest(`/files/${this.fileKey}`);
  }

  // Extract design tokens from Figma file
  // Looks for styles, colors, spacing, and typography defined in Figma
  static async getDesignTokens(): Promise<DesignToken[]> {
    if (!this.isInitialized()) {
      console.warn('Figma not initialized, returning fallback tokens');
      return this.getFallbackTokens();
    }

    try {
      const file = await this.getFile();
      const tokens: DesignToken[] = [];
      
      // Recursively traverse nodes to find design tokens
      const traverseNodes = (nodes: FigmaNode[], path: string = '') => {
        nodes.forEach((node) => {
          const currentPath = path ? `${path}/${node.name}` : node.name;
          
          // Extract colors from fills
          if (node.fills && Array.isArray(node.fills)) {
            node.fills.forEach((fill, index) => {
              if (fill.type === 'SOLID' && fill.color) {
                const { r, g, b, a } = fill.color;
                const hex = this.rgbToHex(r, g, b);
                tokens.push({
                  name: `${node.name.toLowerCase().replace(/\s+/g, '-')}-color${index > 0 ? `-${index}` : ''}`,
                  value: hex,
                  type: 'color',
                  description: `Color from ${currentPath}`,
                });
              }
            });
          }

          // Extract spacing from padding
          if (node.paddingLeft || node.paddingRight || node.paddingTop || node.paddingBottom) {
            const spacing = node.paddingLeft || node.paddingTop || 0;
            tokens.push({
              name: `${node.name.toLowerCase().replace(/\s+/g, '-')}-spacing`,
              value: `${spacing}px`,
              type: 'spacing',
              description: `Spacing from ${currentPath}`,
            });
          }

          // Extract border radius
          if (node.cornerRadius) {
            tokens.push({
              name: `${node.name.toLowerCase().replace(/\s+/g, '-')}-radius`,
              value: `${node.cornerRadius}px`,
              type: 'radius',
              description: `Border radius from ${currentPath}`,
            });
          }

          // Recursively process children
          if (node.children) {
            traverseNodes(node.children, currentPath);
          }
        });
      };

      if (file.document?.children) {
        traverseNodes(file.document.children);
      }

      // If no tokens found, return fallback
      if (tokens.length === 0) {
        console.warn('No design tokens found in Figma file, using fallback tokens');
        return this.getFallbackTokens();
      }

      return tokens;
    } catch (error) {
      console.error('Error fetching Figma tokens:', error);
      console.warn('Falling back to default tokens');
      return this.getFallbackTokens();
    }
  }

  // Get fallback tokens when Figma is not available
  private static getFallbackTokens(): DesignToken[] {
    return [
      {
        name: 'primary-color',
        value: '#007AFF',
        type: 'color',
        description: 'Primary brand color'
      },
      {
        name: 'secondary-color',
        value: '#FF3B30',
        type: 'color',
        description: 'Secondary brand color'
      },
      {
        name: 'spacing-xs',
        value: '4px',
        type: 'spacing',
        description: 'Extra small spacing'
      },
      {
        name: 'spacing-sm',
        value: '8px',
        type: 'spacing',
        description: 'Small spacing'
      },
      {
        name: 'spacing-md',
        value: '16px',
        type: 'spacing',
        description: 'Medium spacing'
      },
      {
        name: 'spacing-lg',
        value: '24px',
        type: 'spacing',
        description: 'Large spacing'
      },
      {
        name: 'border-radius',
        value: '8px',
        type: 'radius',
        description: 'Default border radius'
      },
      {
        name: 'font-size-sm',
        value: '14px',
        type: 'typography',
        description: 'Small font size'
      },
      {
        name: 'font-size-md',
        value: '16px',
        type: 'typography',
        description: 'Medium font size'
      },
      {
        name: 'font-size-lg',
        value: '18px',
        type: 'typography',
        description: 'Large font size'
      }
    ];
  }

  // Convert RGB to hex
  private static rgbToHex(r: number, g: number, b: number): string {
    const toHex = (n: number) => {
      const hex = Math.round(n * 255).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    };
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
  }

  // Get component specifications from Figma
  static async getComponents(): Promise<FigmaComponent[]> {
    if (!this.isInitialized()) {
      return this.getFallbackComponents();
    }

    try {
      const file = await this.getFile();
      const components: FigmaComponent[] = [];

      const traverseComponents = (nodes: FigmaNode[]) => {
        nodes.forEach((node) => {
          // Check if node is a component or component instance
          if (node.type === 'COMPONENT' || node.type === 'INSTANCE') {
            components.push({
              id: node.id,
              name: node.name,
              description: `Component from Figma`,
            });
          }

          if (node.children) {
            traverseComponents(node.children);
          }
        });
      };

      if (file.document?.children) {
        traverseComponents(file.document.children);
      }

      return components.length > 0 ? components : this.getFallbackComponents();
    } catch (error) {
      console.error('Error fetching Figma components:', error);
      return this.getFallbackComponents();
    }
  }

  private static getFallbackComponents(): FigmaComponent[] {
    return [
      {
        id: 'button-primary',
        name: 'Button Primary',
        description: 'Primary action button',
        variants: {
          size: ['small', 'medium', 'large'],
          state: ['default', 'hover', 'pressed', 'disabled']
        }
      },
      {
        id: 'input-field',
        name: 'Input Field',
        description: 'Text input component',
        variants: {
          state: ['default', 'focused', 'error', 'disabled']
        }
      },
      {
        id: 'card',
        name: 'Card',
        description: 'Content card component',
        variants: {
          elevation: ['none', 'low', 'medium', 'high']
        }
      }
    ];
  }

  // Generate React Native styles from Figma tokens
  static generateStylesFromTokens(tokens: DesignToken[]) {
    const styles: Record<string, any> = {};
    
    tokens.forEach(token => {
      const key = token.name.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
      
      switch (token.type) {
        case 'color':
          styles[key] = token.value;
          break;
        case 'spacing':
          styles[key] = parseInt(token.value);
          break;
        case 'typography':
          styles[key] = parseInt(token.value);
          break;
        case 'radius':
          styles[key] = parseInt(token.value);
          break;
        default:
          styles[key] = token.value;
      }
    });
    
    return styles;
  }

  // Sync with Figma (this would be called periodically or on demand)
  static async syncWithFigma() {
    if (!this.figmaToken || !this.fileKey) {
      throw new Error('Figma service not initialized');
    }

    try {
      const tokens = await this.getDesignTokens();
      const components = await this.getComponents();
      
      // Here you would typically save these to your app's state management
      // or local storage for use throughout the app
      
      return { tokens, components };
    } catch (error) {
      console.error('Failed to sync with Figma:', error);
      throw error;
    }
  }
}
