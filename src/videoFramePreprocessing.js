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
 * @file Video frame preprocessing for the VCSG framework.
 */

class VideoFramePreprocessing {
  static getBestCropRegion(canvas, targetSize = 224) {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const { width, height } = canvas;

    const gridStep = 24;
    let bestScore = -Infinity;
    let bestRegion = null;

    const aspectRatio = 1; // For square 224x224 output

    const cropHeight = Math.min(height, Math.round(width / aspectRatio));
    const cropWidth = Math.round(cropHeight * aspectRatio);

    const maxX = width - cropWidth;
    const maxY = height - cropHeight;

    for (let x = 0; x <= maxX; x += gridStep) {
      for (let y = 0; y <= maxY; y += gridStep) {
        const imageData = context.getImageData(
          x,
          y,
          cropWidth,
          cropHeight
        ).data;

        let totalSaturation = 0;
        let totalBrightness = 0;
        const pixelCount = imageData.length / 4;

        for (let i = 0; i < imageData.length; i += 4) {
          const r = imageData[i];
          const g = imageData[i + 1];
          const b = imageData[i + 2];

          const maxRGB = Math.max(r, g, b);
          const minRGB = Math.min(r, g, b);
          const saturation = maxRGB === 0 ? 0 : (maxRGB - minRGB) / maxRGB;
          const brightness = 0.299 * r + 0.587 * g + 0.114 * b;

          totalSaturation += saturation;
          totalBrightness += brightness / 255;
        }

        const averageSaturation = totalSaturation / pixelCount;
        const averageBrightness = totalBrightness / pixelCount;
        const score = averageSaturation * 0.6 + averageBrightness * 0.4;

        if (score > bestScore) {
          bestScore = score;
          bestRegion = { x, y, width: cropWidth, height: cropHeight };
        }
      }
    }

    return bestRegion;
  }

  static prepareCaptureFrame(
    canvas,
    { brightness = 0, saturation = 0, sharpness = 0 } = {}
  ) {
    let result = canvas;

    if (brightness > 0) {
      result = this.increaseBrightness(result, brightness);
    }
    if (saturation > 0) {
      result = this.increaseSaturation(result, saturation);
    }
    if (sharpness > 0) {
      result = this.increaseSharpness(result, sharpness);
    }

    return result;
  }

  static increaseBrightness(canvas, amount) {
    const output = this.cloneCanvas(canvas);
    const context = output.getContext("2d");
    const imageData = context.getImageData(0, 0, output.width, output.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.min(255, data[i] + 255 * amount);
      data[i + 1] = Math.min(255, data[i + 1] + 255 * amount);
      data[i + 2] = Math.min(255, data[i + 2] + 255 * amount);
    }

    context.putImageData(imageData, 0, 0);
    return output;
  }

  static increaseSaturation(canvas, amount) {
    const output = this.cloneCanvas(canvas);
    const context = output.getContext("2d");
    const imageData = context.getImageData(0, 0, output.width, output.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const gray = 0.3 * r + 0.59 * g + 0.11 * b;

      data[i] = Math.min(255, gray + (r - gray) * (1 + amount));
      data[i + 1] = Math.min(255, gray + (g - gray) * (1 + amount));
      data[i + 2] = Math.min(255, gray + (b - gray) * (1 + amount));
    }

    context.putImageData(imageData, 0, 0);
    return output;
  }

  static increaseSharpness(canvas, factor = 1) {
    const outputCanvas = this.cloneCanvas(canvas);
    const context = outputCanvas.getContext("2d");

    // Base sharpening kernel (unsharp mask)
    const baseWeights = [0, -1, 0, -1, 5, -1, 0, -1, 0];

    // Scale weights with factor
    const weights = baseWeights.map((w) =>
      w === 5 ? 1 + 4 * factor : w * factor
    );
    const side = 3;
    const halfSide = Math.floor(side / 2);

    const sourceImage = context.getImageData(
      0,
      0,
      outputCanvas.width,
      outputCanvas.height
    );
    const sourceData = sourceImage.data;
    const width = sourceImage.width;
    const height = sourceImage.height;

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = width;
    tempCanvas.height = height;
    const tempContext = tempCanvas.getContext("2d");
    const resultImage = tempContext.createImageData(width, height);
    const resultData = resultImage.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let r = 0,
          g = 0,
          b = 0;
        for (let cy = 0; cy < side; cy++) {
          for (let cx = 0; cx < side; cx++) {
            const offsetY = y + cy - halfSide;
            const offsetX = x + cx - halfSide;
            if (
              offsetY >= 0 &&
              offsetY < height &&
              offsetX >= 0 &&
              offsetX < width
            ) {
              const offset = (offsetY * width + offsetX) * 4;
              const weight = weights[cy * side + cx];
              r += sourceData[offset] * weight;
              g += sourceData[offset + 1] * weight;
              b += sourceData[offset + 2] * weight;
            }
          }
        }

        const dstOffset = (y * width + x) * 4;
        resultData[dstOffset] = Math.min(Math.max(r, 0), 255);
        resultData[dstOffset + 1] = Math.min(Math.max(g, 0), 255);
        resultData[dstOffset + 2] = Math.min(Math.max(b, 0), 255);
        resultData[dstOffset + 3] = sourceData[dstOffset + 3]; // copy alpha
      }
    }

    context.putImageData(resultImage, 0, 0);
    return outputCanvas;
  }

  static cloneCanvas(sourceCanvas) {
    const clone = document.createElement("canvas");
    clone.width = sourceCanvas.width;
    clone.height = sourceCanvas.height;
    const context = clone.getContext("2d");
    context.drawImage(sourceCanvas, 0, 0);
    return clone;
  }
}

export { VideoFramePreprocessing };
