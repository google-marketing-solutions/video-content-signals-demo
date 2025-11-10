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
 * @file Video frame capture for the VCSG framework.
 */

import { VideoFramePreprocessing } from "./videoFramePreprocessing.js";

class VideoFrameCapture {
  static captureFrame(
    video,
    canvasId = "video_frame_canvas",
    targetSize = 224,
    preprocessingOptions = {
      brightness: 0.1,
      saturation: 0.1,
      sharpness: 0.5,
    }
  ) {
    if (!video || video.readyState < 2) return null;

    const canvas =
      document.getElementById(canvasId) || document.createElement("canvas");
    if (!canvas.id) {
      canvas.id = canvasId;
      canvas.style.display = "none";
      document.body.appendChild(canvas);
    }

    // 1. Create analysis canvas and draw video
    const analysisCanvas = document.createElement("canvas");
    analysisCanvas.width = video.videoWidth;
    analysisCanvas.height = video.videoHeight;
    analysisCanvas.getContext("2d", {
      willReadFrequently: true,
    }).drawImage(video, 0, 0);

    // 2. Get best crop region based on visual analysis
    const region = VideoFramePreprocessing.getBestCropRegion(
      analysisCanvas,
      targetSize
    );

    // 3. Draw the cropped region into target canvas
    canvas.width = targetSize;
    canvas.height = targetSize;
    const targetCtx = canvas.getContext("2d", { willReadFrequently: true });

    try {
      if (!video.hasAttribute("crossorigin")) {
        video.setAttribute("crossorigin", "anonymous");
      }

      targetCtx.drawImage(
        video,
        region.x,
        region.y,
        region.width,
        region.height,
        0,
        0,
        targetSize,
        targetSize
      );
    } catch (error) {
      console.error("Error drawing video to canvas:", error);
    }

    // 4. Apply enhancements (brightness, saturation, sharpness)
    const improvedCanvas = VideoFramePreprocessing.prepareCaptureFrame(
      canvas,
      preprocessingOptions
    );

    return improvedCanvas;
  }
}

export { VideoFrameCapture };
