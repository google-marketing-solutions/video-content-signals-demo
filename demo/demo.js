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
 * @file Demo for the VCSG framework.
 */

let analyseTimer = null;
let lastFrameElement = null;
let history = [];

/**
 * Creates a table cell with the given text content.
 * @param {string} content The text content to set for the cell.
 * @return {!HTMLTableCellElement} The created table cell element.
 */
function createTextCell(content) {
  const td = document.createElement("td");
  td.textContent = content;
  return td;
}

/**
 * Creates a table cell containing a canvas with a downscaled copy of the provided source canvas.
 * @param {!HTMLCanvasElement} sourceCanvas The source canvas to draw from.
 * @return {!HTMLTableCellElement} The created table cell element with the canvas.
 */
function createCanvasCell(sourceCanvas) {
  const td = document.createElement("td");
  const canvas = document.createElement("canvas");
  canvas.width = 56;
  canvas.height = 56;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(sourceCanvas, 0, 0, 56, 56);
  td.appendChild(canvas);
  return td;
}

/**
 * Performs a device benchmark and updates the UI with the results.
 * It retrieves device information, including cores, RAM, benchmark duration,
 * score, and alpha, and displays them in the device info section.
 */
async function performBenchmark() {
  const result = await VCSG.getDeviceBenchmark();
  if (!result) return;

  // Update device benchmark display
  const deviceBenchmark = document.getElementById("device_info");
  if (!deviceBenchmark) return;
  deviceBenchmark.replaceChildren();
  const div = document.createElement("div");
  div.textContent = `🖥️ Cores: ${result.cores} | 💾 Ram: ${
    result.memory
  }GB | ⚙️ Bench: ${result.duration.toFixed(1)}ms | 📊 Score: ${
    result.score
  } | 🏗️ α: ${result.alpha}`;
  deviceBenchmark.appendChild(div);
}

/**
 * Captures a video frame, analyzes it, and updates the UI with the results.
 * It captures a frame from the video, clones it for display, analyzes it using
 * VCSG, and updates the table with the results, including label, category,
 * probability, and processing times. It also updates the banner with stable
 * predictions and manages a history of categories for stability checks.
 */
function captureAndPredict() {
  const tableBody = document.querySelector("#frame_table tbody");
  const currentFrame = document.getElementById("current_frame");

  if (lastFrameElement) currentFrame.removeChild(lastFrameElement);

  const startTime = performance.now();
  const capturedVideoFrame = VCSG.captureVideoFrame();
  capturedVideoFrame.then((frameElement) => {
    const clonedCanvas = frameElement.cloneNode(true);
    const ctx = clonedCanvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(frameElement, 0, 0);
    const frameProcessingTime = performance.now();

    clonedCanvas.style.display = "inline-block";
    clonedCanvas.id = "cloned_frame_" + Date.now();
    currentFrame.appendChild(clonedCanvas);
    lastFrameElement = clonedCanvas;

    VCSG.analyzeVideoFrame(frameElement).then((result) => {
      // Processing time
      const endTime = performance.now();
      const captureTime = (frameProcessingTime - startTime).toFixed(1);
      const analysisTime = (endTime - frameProcessingTime).toFixed(1);
      const totalTime = (endTime - startTime).toFixed(1);

      // Category name and safe status
      const categoryName = result.category.name;
      const safeCategory = result.category.safe ? "✅" : "❌";

      // Create a new row in the table for the prediction result
      const row = document.createElement("tr");
      row.appendChild(createCanvasCell(frameElement));
      row.appendChild(createTextCell("🏷️ " + result.label));
      row.appendChild(
        createTextCell("📂 " + categoryName + " " + safeCategory)
      );
      row.appendChild(createProbabilityCell(result.probability));
      row.appendChild(createTextCell(`🕒 ${totalTime}ms`));
      tableBody.prepend(row);

      // If a low probability prediction is made, compare the last 5 categories and check if we have at least 2 matching categories to assume a stable prediction.
      // If a high probability prediction is made, compare the last 5 categories and check if we have at least 1 matching categories to assume a stable prediction.
      const lastFiveCategories = history.slice(-5);
      const entriesToCheck = result.probability >= 0.75 ? 1 : 2;
      const stablePrediction =
        lastFiveCategories.length >= entriesToCheck &&
        lastFiveCategories.filter((cat) => cat === categoryName).length >=
          entriesToCheck;

      // If the prediction is stable, add or update a banner with the category name.
      if (stablePrediction) {
        const banner = document.getElementById("banner");
        banner.textContent = categoryName;
      }

      // Add category name to history.
      history.push(categoryName);
      if (history.length > 10) {
        history.shift();
      }

      // Update the result box with the latest prediction
      const resultBox = document.getElementById("result");
      resultBox.replaceChildren();
      const lines = [
        "🏷️ Label: " + result.label,
        "🔤 Text: " + (result.text || "(no text)"),
        "📂 Category: " + categoryName + " " + safeCategory,
        "📈 Probability: " + (result.probability * 100).toFixed(1) + "%",
        `🕒 Capture: ${captureTime}ms, Analyze: ${analysisTime}ms, Total: ${totalTime}ms`,
      ];
      for (const line of lines) {
        const div = document.createElement("div");
        div.textContent = line;
        resultBox.appendChild(div);
      }
    });
  });
}

/**
 * Starts the analysis process by setting up an interval to capture and predict
 * video frames. It also updates the UI buttons to reflect the new state.
 */
function startAnalyse() {
  if (analyseTimer) clearInterval(analyseTimer);
  analyseTimer = setInterval(captureAndPredict, 1000);
  updateAnalyseButtons();
}

/**
 * Stops the analysis process by clearing the interval and updating the UI buttons.
 */
function stopAnalyse() {
  if (analyseTimer) {
    clearInterval(analyseTimer);
    analyseTimer = null;
  }
  updateAnalyseButtons();
}

/**
 * Updates the UI buttons to reflect the current analysis state.
 * Disables the start button if analysis is running and enables it otherwise.
 * Disables the stop button if analysis is not running and enables it otherwise.
 */
function updateAnalyseButtons() {
  const startButton = document.getElementById("start_analysis");
  const stopButton = document.getElementById("stop_analysis");
  const isRunning = analyseTimer !== null;
  startButton.disabled = isRunning;
  stopButton.disabled = !isRunning;
}

/**
 * Creates a table cell containing a probability with emoji.
 * @param {number} probability The probability value.
 * @return {!HTMLTableCellElement} The created table cell element.
 */
function createProbabilityCell(probability) {
  const td = document.createElement("td");
  const percent = (probability * 100).toFixed(1);
  let emoji = "➖"; // neutral

  if (probability >= 0.75) emoji = "📈";
  else if (probability <= 0.5) emoji = "📉";

  td.textContent = `${emoji} ${percent}%`;
  return td;
}

/**
 * Initializes the video selector functionality.
 * It sets up an event listener for the video selector to change the video source
 * and reload the video element when a new video is selected. It also clears
 * existing analysis results when switching videos.
 */
function initializeVideoSelector() {
  const videoSelector = document.getElementById("video-selector");
  const videoElement = document.getElementById("video");
  const videoSource = document.getElementById("video-source");

  if (!videoSelector || !videoElement || !videoSource) {
    console.warn("[VCSDemo] Video selector elements not found");
    return;
  }

  videoSelector.addEventListener("change", (event) => {
    const selectedVideo = event.target.value;
    console.log(`[VCSDemo] Switching to video: ${selectedVideo}`);

    // Update the video source
    videoSource.src = selectedVideo;

    // Reload the video with the new source
    videoElement.load();

    // Clear any existing analysis results when switching videos
    clearAnalysisResults();
  });
}

/**
 * Clears the analysis results from the UI.
 * It removes all rows from the frame table, removes the last displayed frame,
 * clears the result box, clears the banner, and resets the analysis history.
 */
function clearAnalysisResults() {
  // Clear the results table
  const tableBody = document.querySelector("#frame_table tbody");
  if (tableBody) {
    tableBody.innerHTML = "";
  }

  // Clear the current frame display
  const currentFrame = document.getElementById("current_frame");
  if (currentFrame && lastFrameElement) {
    currentFrame.removeChild(lastFrameElement);
    lastFrameElement = null;
  }

  // Clear the result box
  const resultBox = document.getElementById("result");
  if (resultBox) {
    resultBox.replaceChildren();
  }

  // Clear the banner
  const banner = document.getElementById("banner");
  if (banner) {
    banner.textContent = "";
  }

  // Reset analysis history
  history = [];

  console.log("[VCSDemo] Analysis results cleared for new video");
}

/**
 * Initializes the demo application.
 * It performs the device benchmark, initializes the video selector,
 * adds cache debugging functions to the window, sets up an event listener
 * for model upgrade events, and logs a message to the console.
 */
window.addEventListener("DOMContentLoaded", async () => {
  performBenchmark();
  initializeVideoSelector();

  // Add cache debugging functions to window for console testing
  window.debugCache = async () => {
    if (window.VCSG && window.VCSG.debugCache) {
      return await window.VCSG.debugCache();
    } else {
      console.warn("VCSG not available yet");
    }
  };

  window.clearCache = async () => {
    if (window.VCSG && window.VCSG.clearModelCache) {
      return await window.VCSG.clearModelCache();
    } else {
      console.warn("VCSG not available yet");
    }
  };

  // Listen for model upgrade events
  window.addEventListener('vcsg-model-upgraded', (event) => {
    console.log(`🔄 Model upgraded to α${event.detail.alpha} (~${event.detail.size}MB)`);

    // Update the device info display
    const deviceInfo = document.getElementById("device_info");
    if (deviceInfo) {
      const upgradeDiv = document.createElement("div");
      upgradeDiv.style.color = "green";
      upgradeDiv.textContent = `✅ Upgraded to optimal model α${event.detail.alpha}`;
      deviceInfo.appendChild(upgradeDiv);
    }
  });

  console.log("🔧 Cache debug functions available: debugCache(), clearCache()");
});
