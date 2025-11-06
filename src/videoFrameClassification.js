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

  /** @private {string} */
  static CACHE_NAME_ = "vcsg-mobilenet-cache";

  /** @private {string} */
  static CACHE_KEY_PREFIX_ = "mobilenet-v";

  /** @private {Array<number>} Available alpha values for MobileNet */
  static AVAILABLE_ALPHAS_ = [0.5, 0.75, 1.0];

  /** @private {number} Default starter alpha for immediate loading */
  static STARTER_ALPHA_ = 0.5;

  /** @private {Object} Model size estimates in MB for progress display */
  static MODEL_SIZES_ = {
    0.5: 3.2,   // ~3.2 MB
    0.75: 6.8,  // ~6.8 MB
    1.0: 16.4   // ~16.4 MB
  };

  /** @private {string} Global log prefix for consistent messaging */
  static LOG_PREFIX_ = "[VCSDemo]";

  /**
   * Stores the model in IndexedDB for local caching with metadata
   * @private
   */
  static async cacheModel_(model, version, alpha) {
    try {
      console.log(`${VideoFrameClassification.LOG_PREFIX_} Caching disabled for MobileNet models (α${alpha})`);
      console.log(`${VideoFrameClassification.LOG_PREFIX_} MobileNet models are pre-cached by TensorFlow.js automatically`);

      // Store metadata about loaded models (without actual caching)
      const existingCacheData = JSON.parse(localStorage.getItem(VideoFrameClassification.CACHE_NAME_) || '{}');
      const cacheData = {
        ...existingCacheData,
        [alpha]: {
          version,
          alpha,
          timestamp: Date.now(),
          size: VideoFrameClassification.MODEL_SIZES_[alpha],
          cached: false, // Indicate this is just metadata
          note: 'MobileNet uses TensorFlow.js built-in caching'
        }
      };

      localStorage.setItem(VideoFrameClassification.CACHE_NAME_, JSON.stringify(cacheData));
      console.log(`${VideoFrameClassification.LOG_PREFIX_} Model α${alpha} metadata stored (TF.js handles actual caching)`);
    } catch (error) {
      console.warn(`${VideoFrameClassification.LOG_PREFIX_} Failed to store metadata for α${alpha}:`, error);
    }
  }

  /**
   * Loads the model from local cache by alpha value
   * @private
   */
  static async loadCachedModel_(version, alpha) {
    try {
      console.log(`${VideoFrameClassification.LOG_PREFIX_} Checking for cached model α${alpha}`);

      // Check if metadata exists for this alpha
      const cacheData = JSON.parse(localStorage.getItem(VideoFrameClassification.CACHE_NAME_) || '{}');
      const modelData = cacheData[alpha];

      if (!modelData || modelData.version !== version) {
        console.log(`${VideoFrameClassification.LOG_PREFIX_} No cache metadata found for α${alpha}`);
        return null;
      }

      // Check if it's recently loaded (within last hour)
      const age = Date.now() - modelData.timestamp;
      const oneHour = 60 * 60 * 1000;

      if (age < oneHour) {
        console.log(`${VideoFrameClassification.LOG_PREFIX_} Model α${alpha} was recently loaded, TF.js may have it cached`);
        console.log(`${VideoFrameClassification.LOG_PREFIX_} Attempting to load α${alpha} (may use TF.js cache)`);

        // Let MobileNet handle its own caching
        try {
          const model = await mobilenet.load({
            version: version,
            alpha: alpha,
          });

          if (model && model.classify) {
            console.log(`${VideoFrameClassification.LOG_PREFIX_} Successfully loaded model α${alpha} (possibly from TF.js cache)`);
            return model;
          }
        } catch (error) {
          console.warn(`${VideoFrameClassification.LOG_PREFIX_} Failed to load α${alpha} from TF.js cache:`, error);
        }
      }

      return null;
    } catch (error) {
      console.warn(`${VideoFrameClassification.LOG_PREFIX_} Failed to check cached model α${alpha}:`, error);
      return null;
    }
  }

  /**
   * Clears old cached models (older than 7 days)
   * @private
   */
  static async clearOldCache_() {
    try {
      const cacheData = JSON.parse(localStorage.getItem(VideoFrameClassification.CACHE_NAME_) || '{}');
      const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
      let hasChanges = false;

      for (const [alpha, modelData] of Object.entries(cacheData)) {
        const age = Date.now() - modelData.timestamp;
        if (age > maxAge) {
          console.log(`${VideoFrameClassification.LOG_PREFIX_} Clearing old cached model α${alpha}`);
          try {
            await tf.io.removeModel(`indexeddb://${modelData.cacheKey}`);
            delete cacheData[alpha];
            hasChanges = true;
          } catch (error) {
            console.warn(`${VideoFrameClassification.LOG_PREFIX_} Failed to remove old model α${alpha}:`, error);
          }
        }
      }

      if (hasChanges) {
        localStorage.setItem(VideoFrameClassification.CACHE_NAME_, JSON.stringify(cacheData));
      }
    } catch (error) {
      console.warn(`${VideoFrameClassification.LOG_PREFIX_} Failed to clear old cache:`, error);
    }
  }

  /**
   * Loads a model with progress indication
   * @private
   */
  static async loadModelWithProgress_(version, alpha, isBackground = false) {
    const size = VideoFrameClassification.MODEL_SIZES_[alpha];
    const action = isBackground ? "Background loading" : "Loading";

    console.log(`${VideoFrameClassification.LOG_PREFIX_} ${action} MobileNet α${alpha} (~${size}MB)...`);
    const startTime = performance.now();

    try {
      const model = await mobilenet.load({
        version: version,
        alpha: alpha,
      });

      const duration = ((performance.now() - startTime) / 1000).toFixed(1);
      console.log(`${VideoFrameClassification.LOG_PREFIX_} Model α${alpha} loaded in ${duration}s`);

      return model;
    } catch (error) {
      console.error(`${VideoFrameClassification.LOG_PREFIX_} Failed to load α${alpha}:`, error);
      throw error;
    }
  }

  static async loadModel() {
    if (!VideoFrameClassification.model_) {
      // Run device benchmark first
      if (!VideoFrameClassification.deviceBenchmark_) {
        VideoFrameClassification.deviceBenchmark_ = await performDeviceBenchmark();
      }

      const version = VideoFrameClassification.MOBILENET_VERSION_;
      const benchmarkAlpha = VideoFrameClassification.deviceBenchmark_.alpha || 1.0;
      const starterAlpha = VideoFrameClassification.STARTER_ALPHA_;

      // Clear old cached models
      await VideoFrameClassification.clearOldCache_();

      console.log(`${VideoFrameClassification.LOG_PREFIX_} Strategy: starter α${starterAlpha} → optimal α${benchmarkAlpha}`);

      // Load starter model (0.5) first for immediate availability
      let starterModel = await VideoFrameClassification.loadCachedModel_(version, starterAlpha);

      if (!starterModel) {
        starterModel = await VideoFrameClassification.loadModelWithProgress_(version, starterAlpha);
        await VideoFrameClassification.cacheModel_(starterModel, version, starterAlpha);
      }

      // Set starter model as current model
      VideoFrameClassification.model_ = starterModel;

      // If benchmark suggests a different alpha, load it in background
      if (benchmarkAlpha !== starterAlpha) {
        VideoFrameClassification.loadOptimalModelInBackground_(version, benchmarkAlpha);
      }
    }
    return VideoFrameClassification.model_;
  }

  /**
   * Loads the optimal model in the background based on device benchmark
   * @private
   */
  static async loadOptimalModelInBackground_(version, targetAlpha) {
    try {
      // Check if target model is already cached
      let optimalModel = await VideoFrameClassification.loadCachedModel_(version, targetAlpha);

      if (!optimalModel) {
        optimalModel = await VideoFrameClassification.loadModelWithProgress_(version, targetAlpha, true);
        await VideoFrameClassification.cacheModel_(optimalModel, version, targetAlpha);
      }

      // Replace the current model with the optimal one
      if (VideoFrameClassification.model_) {
        VideoFrameClassification.model_.dispose();
      }

      VideoFrameClassification.model_ = optimalModel;
      console.log(`${VideoFrameClassification.LOG_PREFIX_} Upgraded to optimal model α${targetAlpha}`);

      // Dispatch upgrade event for UI updates
      window.dispatchEvent(new CustomEvent('vcsg-model-upgraded', {
        detail: {
          alpha: targetAlpha,
          version: version,
          size: VideoFrameClassification.MODEL_SIZES_[targetAlpha]
        }
      }));

    } catch (error) {
      console.warn(`${VideoFrameClassification.LOG_PREFIX_} Background upgrade to α${targetAlpha} failed:`, error);
    }
  }

  /**
   * Gets cached model information for debugging
   * @static
   */
  static async getCacheInfo() {
    const cacheData = JSON.parse(localStorage.getItem(VideoFrameClassification.CACHE_NAME_) || '{}');

    // Get TensorFlow.js internal models list
    let tfModels = {};
    try {
      tfModels = await tf.io.listModels();
    } catch (error) {
      console.warn(`${VideoFrameClassification.LOG_PREFIX_} Failed to list TF.js models:`, error);
    }

    const info = {
      loadedModels: Object.keys(cacheData).map(alpha => parseFloat(alpha)),
      details: cacheData,
      totalSizeMB: Object.values(cacheData).reduce((sum, model) => sum + model.size, 0),
      tfModels: Object.keys(tfModels),
      note: 'MobileNet uses TensorFlow.js built-in caching mechanism'
    };

    console.log(`${VideoFrameClassification.LOG_PREFIX_} Cache info:`, info);
    return info;
  }

  /**
   * Clears all cached models and metadata
   * @static
   */
  static async clearCache() {
    try {
      console.log(`${VideoFrameClassification.LOG_PREFIX_} Clearing model metadata...`);

      // Clear localStorage metadata
      localStorage.removeItem(VideoFrameClassification.CACHE_NAME_);

      console.log(`${VideoFrameClassification.LOG_PREFIX_} Model metadata cleared`);
      console.log(`${VideoFrameClassification.LOG_PREFIX_} Note: TensorFlow.js handles its own model caching`);
    } catch (error) {
      console.error(`${VideoFrameClassification.LOG_PREFIX_} Failed to clear cache:`, error);
    }
  }

  static async classify(canvas) {
    const model = await VideoFrameClassification.loadModel();
    let predictions = await model.classify(canvas);
    return predictions;
  }

  static getDeviceBenchmark() {
    if (!VideoFrameClassification.deviceBenchmark_) {
      VideoFrameClassification.deviceBenchmark_ = performDeviceBenchmark().then(
        (benchmark) => {
          VideoFrameClassification.deviceBenchmark_ = benchmark;
          return benchmark;
        }
      );
    }
    return VideoFrameClassification.deviceBenchmark_;
  }
}

async function performDeviceBenchmark() {
  console.log(`${VideoFrameClassification.LOG_PREFIX_} Running device benchmark...`);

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
  if (score >= 3) alpha = 1.0;      // High-end device: full model
  else if (score >= 2) alpha = 0.75; // Mid-range device: medium model
  else alpha = 0.5;                  // Low-end device: small model

  const result = { cores, memory, duration, score, alpha };
  console.log(`${VideoFrameClassification.LOG_PREFIX_} Benchmark: ${duration.toFixed(1)}ms | ${cores}cores | ${memory}GB | Score:${score} → α${alpha}`);

  return result;
}

export { VideoFrameClassification };
