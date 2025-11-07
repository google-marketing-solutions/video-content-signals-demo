/**
 * @license Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * @author mbordihn@google.com (Markus Bordihn)
 * @file Label to category mapping for the IAB taxonomy.
 */

import { labelToCategoryMap } from "./labels/labelToCategoryMap.js";
import { bannedLabels } from "./labels/bannedLabels.js";

class LabelMapper {
  static previousLabels = [];

  /**
   * Maps predictions to a safe category, ignoring banned labels.
   * @param {Array} predictions
   * @returns {{
   *   label: string,
   *   category: string,
   *   probability: number,
   *   safe: boolean,
   *   reason?: string
   * }}
   */
  static mapPredictions(predictions = []) {
    for (const prediction of predictions) {
      const cleanedLabels = prediction.className
        .toLowerCase()
        .split(",")
        .map((label) => label.trim());

      for (const label of cleanedLabels) {
        if (bannedLabels.has(label)) continue;

        const category = labelToCategoryMap[label];
        if (category) {
          this._addToHistory(label);
          return {
            label,
            name: category,
            probability: prediction.probability,
            safe: true,
          };
        }
      }
    }

    // Fallback when no valid label found
    const topLabel = predictions[0]?.className ?? "Unknown";
    const fallback = this._fallbackFromHistory();

    return {
      label: topLabel,
      name: fallback ?? "Unknown",
      probability: predictions[0]?.probability ?? 0,
      safe: false,
      reason: "No valid label found; using fallback or top label",
    };
  }

  static _addToHistory(label) {
    this.previousLabels.push(label);
    if (this.previousLabels.length > 20) {
      this.previousLabels.shift();
    }
  }

  static _fallbackFromHistory() {
    for (let i = this.previousLabels.length - 1; i >= 0; i--) {
      const label = this.previousLabels[i];
      const category = labelToCategoryMap[label];
      if (category && !bannedLabels.has(label)) {
        return category;
      }
    }
    return null;
  }
}

export { LabelMapper };
