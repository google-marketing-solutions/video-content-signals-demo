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
 * @file Video Content Signals Demo framework for video classification and content analysis.
 */

import { VideoElementDetector } from "./videoElementDetector.js";
import { VideoFrameCapture } from "./videoFrameCapture.js";
import { VideoFrameClassification } from "./videoFrameClassification.js";
import { LabelMapper } from "./labelMapper.js";
import { StructuredDataExporter } from "./structuredDataExporter.js";

/**
 * Main Video Content Signals Demo Framework class.
 * Provides methods for video frame analysis and content classification.
 */
class Framework {
  constructor() {
    /** @private {boolean} */
    this.isModelReady_ = false;
  }

  prepare() {
    console.log("[Video Content Signals Demo] Preparing framework...");
    VideoFrameClassification.loadModel();
    this.isModelReady_ = true;
  }

  async getDeviceBenchmark() {
    const benchmark = await VideoFrameClassification.getDeviceBenchmark();
    if (benchmark) {
      console.log(
        `[Video Content Signals Demo] TF Benchmark duration: ${benchmark.duration.toFixed(
          1
        )}ms (Cores: ${benchmark.cores}, Memory: ${
          benchmark.memory
        }GB), Score: ${benchmark.score}, Alpha: ${benchmark.alpha}`
      );
    } else {
      console.warn("[Video Content Signals Demo] No device benchmark available.");
    }
    return benchmark;
  }

  /**
   * Finds a video element on the page and analyzes the current frame.
   * @return {!Promise<?{label: string, category: string, probability: number, text: string}>}
   */
  async findAndAnalyzeCurrentFrame() {
    if (!this.isModelReady_) {
      console.warn("[Video Content Signals Demo] Model is not ready.");
      return null;
    }

    const video = VideoElementDetector.getVideoElement();
    if (!video) return null;

    const canvas = VideoFrameCapture.captureFrame(video);
    if (!canvas) return null;

    const predictions = await VideoFrameClassification.classify(canvas);
    const top = predictions[0] || { className: "Unknown", probability: 0 };
    const category = LabelMapper.mapLabelToCategory(top.className);
    const result = StructuredDataExporter.export(top, category);

    console.log("[Video Content Signals Demo] Prediction Result:", result);
    return result;
  }

  /**
   * Captures a canvas from the video element if available.
   * @return {!Promise<?HTMLCanvasElement>}
   */
  async captureVideoFrame() {
    const video = VideoElementDetector.getVideoElement();
    if (!video) {
      console.warn("[Video Content Signals Demo] Video not ready");
      return null;
    }

    const canvas = VideoFrameCapture.captureFrame(video);
    if (!canvas) {
      console.warn("[Video Content Signals Demo] No frame captured");
      return null;
    }

    return canvas;
  }

  /**
   * Analyses a captured canvas and returns classification results.
   * @param {!HTMLCanvasElement} canvas
   * @return {!Promise<?{ label: string, category: string, probability: number, text: string }>}
   */
  async analyzeVideoFrame(canvas) {
    if (!this.isModelReady_) {
      console.warn("[Video Content Signals Demo] Model is not ready.");
      return null;
    }

    const predictions = await VideoFrameClassification.classify(canvas);
    const topPrediction = predictions[0] || {
      className: "Unknown",
      probability: 0,
    };
    const category = LabelMapper.mapPredictions(predictions);
    return StructuredDataExporter.export(
      topPrediction,
      category,
      "",
      predictions
    );
  }

  async debug() {
    try {
      const canvas = await this.captureVideoFrame();
      if (!canvas) {
        console.warn("⚠️ No canvas captured for debug");
        return;
      }

      const result = await this.analyzeVideoFrame(canvas);
      if (result) {
        console.log("📊 Predictions:", result.predictions);
        console.log("🖼️ Label:", result.label);
        console.log("📂 Category:", result.category);
        console.log(
          `📈 Probability: ${((result.probability || 0) * 100).toFixed(1)}%`
        );
        console.log(
          `🔤 Text: ${result.text ? result.text : "(no text detected)"}`
        );

        const dataUrl = canvas.toDataURL("image/png");
        console.log(
          "%c ",
          `font-size:1px; padding:80px 160px; background:url(${dataUrl}) no-repeat; background-size: contain;`
        );
      } else {
        console.warn("⚠️ No result from analysis");
      }
    } catch (error) {
      console.error("❌ Debug analysis failed:", error);
    }
  }

  /**
   * Debug function to check model caching status
   * @return {!Promise<?{cache: boolean, entries: number, keys: !Array<string>}>}
   */
  async debugCache() {
    try {
      console.log("🔍 Checking cache status...");
      const cacheInfo = await VideoFrameClassification.getCacheInfo();
      return cacheInfo;
    } catch (error) {
      console.error("❌ Cache debug failed:", error);
      return null;
    }
  }

  /**
   * Debug function to clear all cached models
   */
  async clearModelCache() {
    try {
      console.log("🧹 Clearing model cache...");
      await VideoFrameClassification.clearCache();
      console.log("✅ Cache cleared successfully");
    } catch (error) {
      console.error("❌ Failed to clear cache:", error);
    }
  }
}

// Exporting the VCSG instance
const Instance = new Framework();
window.VCSG = Instance;

// Adding lazy loading for the model
window.addEventListener("DOMContentLoaded", async () => {
  const hasVideo = !!document.querySelector('video');
  if (hasVideo) {
    console.info("[Video Content Signals Demo] Video element found. Preparing model...");
    await VCSG.prepare();
  } else {
    console.info("[Video Content Signals Demo] No video element found. Delaying model preparation.");
  }
});

export { Framework, Instance };
