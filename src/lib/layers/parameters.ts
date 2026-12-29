// Based on BlockDL by Aryagm. Changes Copyright (c) 2025-2026 Krushna Parmar.
// This file is under the Mozilla Public License 2.0: https://mozilla.org/MPL/2.0/. SPDX-License-Identifier: MPL-2.0
/**
 * Layer Parameter Utilities
 *
 * Handles parameter processing, form field generation, and default values
 * for all layer types. This provides a clean interface for parameter management.
 */

import {
  layerDefinitions,
  type ParameterDefinition,
} from "../layer-definitions";

// ============================================================================
// LEGACY COMPATIBILITY TYPES
// ============================================================================

export type LayerParamValue = string | number | boolean;
export type LayerParams = Record<string, LayerParamValue>;

// Form field configuration for layer parameter editing (legacy format)
export interface LayerFormField {
  key: string;
  label: string;
  type: "number" | "text" | "select" | "boolean";
  options?: { value: string; label: string; description?: string }[];
  min?: number;
  max?: number;
  step?: number;
  default?: string | number | boolean;
  validation?: {
    min?: number;
    max?: number;
    required?: boolean;
    pattern?: string;
  };
  show?: (params: Record<string, LayerParamValue>) => boolean;
}

// ============================================================================
// PARAMETER UTILITIES
// ============================================================================

/**
 * Get default parameters for a layer type
 */
export function getDefaultParams(
  layerType: string
): Record<string, LayerParamValue> {
  const definition = layerDefinitions[layerType];
  if (!definition) return {};

  const defaultParams: Record<string, LayerParamValue> = {};

  definition.parameters.forEach((param: ParameterDefinition) => {
    if (param.default !== undefined) {
      defaultParams[param.key] = param.default;
    }
  });

  // Add multiplier default for layers that support it
  if (definition.supportsMultiplier) {
    defaultParams.multiplier = 1;
  }

  return defaultParams;
}

/**
 * Get form specification for a layer type (legacy compatibility)
 */
export function getLayerFormSpec(layerType: string): LayerFormField[] {
  const definition = layerDefinitions[layerType];
  if (!definition) return [];

  const formSpec: LayerFormField[] = definition.parameters.map(
    (param: ParameterDefinition) => {
      const field: LayerFormField = {
        key: param.key,
        label: param.label,
        type: param.type,
        options: param.options,
        min: param.validation?.min,
        max: param.validation?.max,
        default: param.default,
        validation: param.validation,
      };

      // Convert conditional logic from new system to old function format
      if (param.conditional?.showWhen) {
        field.show = (params: Record<string, LayerParamValue>) => {
          return Object.entries(param.conditional!.showWhen!).every(
            ([paramKey, allowedValues]) => {
              const currentValue = String(params[paramKey] || "");
              if (Array.isArray(allowedValues)) {
                return allowedValues.includes(currentValue);
              }
              return allowedValues === currentValue;
            }
          );
        };
      }

      return field;
    }
  );

  // Add multiplier parameter for layers that support it
  if (definition.supportsMultiplier) {
    formSpec.push({
      key: "multiplier",
      label: "Multiplier",
      type: "number",
      default: 1,
      validation: { min: 1, max: 20 },
    });
  }

  return formSpec;
}

/**
 * Get parameter information for a specific layer
 */
export function getParameterInfo(
  layerType: string,
  paramKey: string
): ParameterDefinition | undefined {
  const definition = layerDefinitions[layerType];
  if (!definition) return undefined;

  return definition.parameters.find(
    (param: ParameterDefinition) => param.key === paramKey
  );
}

/**
 * Get parameter count for a layer (for UI display purposes)
 */
export function getTotalParameterCount(layerType: string): number {
  const definition = layerDefinitions[layerType];
  if (!definition) return 0;

  let count = definition.parameters.length;

  // Add multiplier for layers that support it
  if (definition.supportsMultiplier) {
    count += 1;
  }

  return count;
}
