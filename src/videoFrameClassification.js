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
 * @file Video frame classification for the VCSG framework.
 */

import * as tf from "@tensorflow/tfjs";
import * as mobilenet from "@tensorflow-models/mobilenet";

/**
 * Handles video frame classification using TensorFlow.js and MobileNet.
 */
class VideoFrameClassification {
  /** @private {Object|null} */
  static model_ = null;

  /** @private {number} */
  static MOBILENET_VERSION_ = 2;

  /** @private {Object|null} */
  static deviceBenchmark_ = null;

  /** @private {Array<number>} Available alpha values for MobileNet */
  static AVAILABLE_ALPHAS_ = [0.5, 0.75, 1.0];

  /** @private {number} Default alpha for model loading */
  static DEFAULT_ALPHA_ = 1.0;

  /** @private {Object} Model size estimates in MB for progress display */
  static MODEL_SIZES_ = {
    0.5: 3.2, // ~3.2 MB
    0.75: 6.8, // ~6.8 MB
    1.0: 16.4, // ~16.4 MB
  };

  /** @private {string} Global log prefix for consistent messaging */
  static LOG_PREFIX_ = "[VCSDemo]";

  /**
   * Loads a model with progress indication
   * @private
   */

  /**
   * Loads a model with progress indication
   * @private
   */
  static async loadModelWithProgress_(version, alpha) {
    const size = VideoFrameClassification.MODEL_SIZES_[alpha];

    console.log(
      `${VideoFrameClassification.LOG_PREFIX_} Loading MobileNet α${alpha} (~${size}MB)...`
    );
    const startTime = performance.now();

    try {
      const model = await mobilenet.load({
        version: version,
        alpha: alpha,
      });

      const duration = ((performance.now() - startTime) / 1000).toFixed(1);
      console.log(
        `${VideoFrameClassification.LOG_PREFIX_} Model α${alpha} loaded in ${duration}s`
      );

      return model;
    } catch (error) {
      console.error(
        `${VideoFrameClassification.LOG_PREFIX_} Failed to load α${alpha}:`,
        error
      );
      throw error;
    }
  }

  static async loadModel() {
    if (!VideoFrameClassification.model_) {
      // Ensure benchmark is loaded first
      const benchmark =
        await VideoFrameClassification.getDeviceBenchmark();

      const version = VideoFrameClassification.MOBILENET_VERSION_;
      const benchmarkAlpha = benchmark.alpha || 1.0;

      console.log(
        `${VideoFrameClassification.LOG_PREFIX_} Loading model with α${benchmarkAlpha} based on device capability`
      );

      // Load model directly based on benchmark results
      VideoFrameClassification.model_ =
        await VideoFrameClassification.loadModelWithProgress_(
          version,
          benchmarkAlpha
        );
    }
    return VideoFrameClassification.model_;
  }

  static async classify(canvas) {
    const model = await VideoFrameClassification.loadModel();
    let predictions = await model.classify(canvas);
    return predictions;
  }

  static getDeviceBenchmark() {
    if (!VideoFrameClassification.deviceBenchmark_) {
      VideoFrameClassification.deviceBenchmark_ = performDeviceBenchmark();
    }
    return VideoFrameClassification.deviceBenchmark_;
  }
}

async function performDeviceBenchmark() {
  console.log(
    `${VideoFrameClassification.LOG_PREFIX_} Running device benchmark...`
  );

  // Get device capabilities
  const cores = navigator.hardwareConcurrency || 2;
  const memory = navigator.deviceMemory || 4;

  // Warmup TensorFlow.js
  tf.matMul(tf.zeros([16, 16]), tf.zeros([16, 16])).dataSync();

  // Perform benchmark (matrix multiplication)
  let duration = 0;
  tf.tidy(() => {
    const benchmarkStart = performance.now();
    const size = 128;
    const testA = tf.randomNormal([size, size]);
    const testB = tf.randomNormal([size, size]);
    const result = tf.matMul(testA, testB);
    result.dataSync();
    const benchmarkEnd = performance.now();
    duration = benchmarkEnd - benchmarkStart;
    testA.dispose();
    testB.dispose();
    result.dispose();
  });

  // Calculate performance score
  let score = 0;
  if (cores >= 8) score += 1;
  if (memory >= 6) score += 1;
  if (duration < 30) score += 2;
  else if (duration < 60) score += 1;

  // Determine optimal alpha based on device capabilities (only valid values: 0.5, 0.75, 1.0)
  let alpha = 0.5; // Default to smallest model
  if (score >= 3) alpha = 1.0; // High-end device: full model
  else if (score >= 2) alpha = 0.75; // Mid-range device: medium model
  else alpha = 0.5; // Low-end device: small model

  const result = { cores, memory, duration, score, alpha };
  console.log(
    `${VideoFrameClassification.LOG_PREFIX_} Benchmark: ${duration.toFixed(
      1
    )}ms | ${cores}cores | ${memory}GB | Score:${score} → α${alpha}`
  );

  return result;
}

export { VideoFrameClassification };
