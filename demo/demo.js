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
let processOverviewCollapsed = false;

function createTextCell(content) {
  const td = document.createElement("td");
  td.textContent = content;
  return td;
}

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

function captureAndPredict() {
  const tableBody = document.querySelector("#frame_table tbody");
  const currentFrame = document.getElementById("current_frame");

  // Clear previous frames and messages
  while (currentFrame.firstChild) {
    currentFrame.removeChild(currentFrame.firstChild);
  }
  lastFrameElement = null;

  const startTime = performance.now();

  // Show loading indicator
  const loadingIndicator = document.createElement("div");
  loadingIndicator.textContent = "Capturing frame...";
  loadingIndicator.style.padding = "10px";
  loadingIndicator.style.textAlign = "center";
  currentFrame.appendChild(loadingIndicator);

  VCSG.captureVideoFrame()
    .then((frameElement) => {
      // Remove loading indicator
      if (loadingIndicator.parentNode) {
        loadingIndicator.parentNode.removeChild(loadingIndicator);
      }

      // Remove any existing error messages
      const errorMessages = currentFrame.querySelectorAll(
        'div[style*="color: red"]'
      );
      errorMessages.forEach((msg) => {
        if (msg.parentNode) {
          msg.parentNode.removeChild(msg);
        }
      });

      // Check if frameElement is null
      if (!frameElement) {
        console.error("Captured video frame is null. Aborting processing.");

        // Show error message in the UI
        const errorMsg = document.createElement("div");
        errorMsg.textContent =
          "⚠️ Could not capture video frame. Verify that video is playing.";
        errorMsg.style.color = "red";
        errorMsg.style.padding = "10px";
        errorMsg.style.textAlign = "center";
        currentFrame.appendChild(errorMsg);

        // If in auto-analysis mode, the timer will automatically try again
        // If in manual mode, the user needs to click the button again
        return;
      }

      try {
        const clonedCanvas = frameElement.cloneNode(true);
        const ctx = clonedCanvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(frameElement, 0, 0);
        const frameProcessingTime = performance.now();

        clonedCanvas.style.display = "inline-block";
        clonedCanvas.id = "cloned_frame_" + Date.now();
        currentFrame.appendChild(clonedCanvas);
        lastFrameElement = clonedCanvas;

        VCSG.analyzeVideoFrame(frameElement)
          .then((result) => {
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

            // Check for stable prediction (requires fewer matches with high confidence)
            const lastFiveCategories = history.slice(-5);
            const entriesToCheck = result.probability >= 0.75 ? 1 : 2;
            const stablePrediction =
              lastFiveCategories.length >= entriesToCheck &&
              lastFiveCategories.filter((cat) => cat === categoryName).length >=
                entriesToCheck;

            // If the prediction is stable, add or update a banner with the category name.
            if (stablePrediction) {
              const banner = document.getElementById("banner");
              const previousContent = banner.textContent;

              // Update banner content
              banner.textContent = categoryName;

              // Only trigger animation if content actually changed
              if (previousContent !== categoryName) {
                // Remove the class to reset animation
                banner.classList.remove("highlight");

                // Force a reflow to restart the animation
                void banner.offsetWidth;

                // Add the highlight class to trigger the animation
                banner.classList.add("highlight");

                // Remove highlight class after animation completes
                setTimeout(() => {
                  banner.classList.remove("highlight");
                }, 2000);
              }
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
          })
          .catch((error) => {
            console.error("Error analyzing video frame:", error);

            // Show error message in the UI
            const resultBox = document.getElementById("result");
            if (resultBox) {
              resultBox.replaceChildren();
              const errorDiv = document.createElement("div");
              errorDiv.textContent =
                "❌ Error: Could not analyze frame. " + error.message;
              errorDiv.style.color = "red";
              resultBox.appendChild(errorDiv);
            }
          });
      } catch (error) {
        console.error("Error processing frame:", error);

        // Show error message in UI
        const errorMsg = document.createElement("div");
        errorMsg.textContent = "❌ Error: " + error.message;
        errorMsg.style.color = "red";
        currentFrame.appendChild(errorMsg);
      }
    })
    .catch((error) => {
      console.error("Error capturing video frame:", error);

      // Remove loading indicator
      if (loadingIndicator.parentNode) {
        loadingIndicator.parentNode.removeChild(loadingIndicator);
      }

      // Remove existing error messages before showing a new one
      const errorMessages = currentFrame.querySelectorAll(
        'div[style*="color: red"]'
      );
      errorMessages.forEach((msg) => {
        if (msg.parentNode) {
          msg.parentNode.removeChild(msg);
        }
      });

      // Show error in UI
      const errorMsg = document.createElement("div");
      errorMsg.textContent = "❌ Error capturing frame: " + error.message;
      errorMsg.style.color = "red";
      errorMsg.style.padding = "10px";
      errorMsg.style.textAlign = "center";
      currentFrame.appendChild(errorMsg);
    });
}

function startAnalyse() {
  if (analyseTimer) clearInterval(analyseTimer);
  analyseTimer = setInterval(captureAndPredict, 900);

  // Auto-start video if paused
  const videoElement = document.getElementById("video");
  if (videoElement && videoElement.paused) {
    console.log("[VCSDemo] Starting video playback automatically");
    videoElement
      .play()
      .then(() => {
        console.log("[VCSDemo] Video playback started successfully");
      })
      .catch((err) => {
        console.warn("[VCSDemo] Could not auto-start video:", err);

        const deviceInfo = document.getElementById("device_info");
        if (deviceInfo) {
          const playbackDiv = document.createElement("div");
          playbackDiv.style.color = "orange";
          playbackDiv.textContent =
            "⚠️ Please click on the video to start playback";
          deviceInfo.appendChild(playbackDiv);
        }
      });
  }

  updateAnalyseButtons();
}

function stopAnalyse() {
  if (analyseTimer) {
    clearInterval(analyseTimer);
    analyseTimer = null;
  }
  updateAnalyseButtons();
}

function updateAnalyseButtons() {
  const startButton = document.getElementById("start_analysis");
  const stopButton = document.getElementById("stop_analysis");
  const analyzeFrameButton = document.getElementById("analyze_frame");

  const isRunning = analyseTimer !== null;

  // Set disabled state
  startButton.disabled = isRunning;
  stopButton.disabled = !isRunning;
  analyzeFrameButton.disabled = isRunning;
}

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
 * Initialize video selector functionality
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

    // Stop current analysis
    stopAnalyse();

    // Clear any existing analysis results when switching videos
    clearAnalysisResults();

    // Reload the video with the new source
    videoElement.load();

    // Setup event listener to start analysis when the new video is ready
    videoElement.addEventListener(
      "canplaythrough",
      () => {
        console.log(
          `[VCSDemo] New video ready, starting analysis and playback`
        );

        startAnalyse();
        videoElement
          .play()
          .then(() => {
            console.log("[VCSDemo] Video playback started successfully");
          })
          .catch((err) => {
            console.warn("[VCSDemo] Autoplay prevented:", err);
          });
      },
      { once: true }
    );
  });
}

/**
 * Clear analysis results when switching videos
 */
function clearAnalysisResults() {
  // Clear the results table
  const tableBody = document.querySelector("#frame_table tbody");
  if (tableBody) {
    tableBody.innerHTML = "";
  }

  // Clear the current frame display
  const currentFrame = document.getElementById("current_frame");
  if (currentFrame) {
    while (currentFrame.firstChild) {
      currentFrame.removeChild(currentFrame.firstChild);
    }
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
    const previousContent = banner.textContent;
    banner.textContent = "";

    // If there was previously content, show clearing animation
    if (previousContent) {
      banner.classList.remove("highlight");
      void banner.offsetWidth;
      banner.classList.add("highlight");

      setTimeout(() => {
        banner.classList.remove("highlight");
      }, 2000);
    }
  }

  // Reset analysis history
  history = [];

  // Update button states
  updateAnalyseButtons();

  console.log("[VCSDemo] Analysis results cleared for new video");
}

/**
 * Initialize the video and analysis process once the VCSG framework is ready
 */
function initializeVCSG() {
  const videoElement = document.getElementById("video");
  if (!videoElement) return;

  console.log("[VCSDemo] VCSG ready, initializing video and analysis");

  // Reset video and analysis state
  videoElement.pause();
  clearAnalysisResults();
  startAnalyse();

  // Attempt to play the video
  videoElement
    .play()
    .then(() => {
      console.log("[VCSDemo] Video playback started successfully");
    })
    .catch((err) => {
      console.warn("[VCSDemo] Autoplay prevented:", err);

      const deviceInfo = document.getElementById("device_info");
      if (deviceInfo) {
        const playbackDiv = document.createElement("div");
        playbackDiv.style.color = "orange";
        playbackDiv.textContent =
          "⚠️ Please click on the video to start playback";
        deviceInfo.appendChild(playbackDiv);
      }
    });
}

window.addEventListener("DOMContentLoaded", async () => {
  performBenchmark();
  initializeVideoSelector();

  // Initialize VCSG when ready
  if (window.VCSG) {
    console.log("[VCSDemo] VCSG already available");
    initializeVCSG();
  } else {
    console.log("[VCSDemo] Waiting for VCSG to be ready...");

    const observer = new MutationObserver((mutations, obs) => {
      if (window.VCSG) {
        console.log("[VCSDemo] VCSG is now available");
        initializeVCSG();
        obs.disconnect();
      }
    });

    observer.observe(document, {
      childList: true,
      subtree: true,
    });
  }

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
  window.addEventListener("vcsg-model-upgraded", (event) => {
    console.log(
      `🔄 Model upgraded to α${event.detail.alpha} (~${event.detail.size}MB)`
    );

    // Update the device info display
    const deviceInfo = document.getElementById("device_info");
    if (deviceInfo) {
      const upgradeDiv = document.createElement("div");
      upgradeDiv.style.color = "green";
      upgradeDiv.textContent = `✅ Upgraded to optimal model α${event.detail.alpha}`;
      deviceInfo.appendChild(upgradeDiv);
    }
  });

  // Setup collapsible process overview section
  const toggleProcessBtn = document.getElementById("toggle-process");
  const processContent = document.getElementById("process-content");
  const toggleIcon = document.querySelector(".toggle-icon");

  if (toggleProcessBtn && processContent) {
    toggleProcessBtn.addEventListener("click", function () {
      processOverviewCollapsed = !processOverviewCollapsed;

      if (processOverviewCollapsed) {
        processContent.classList.add("collapsed");
        toggleIcon.classList.add("collapsed");
      } else {
        processContent.classList.remove("collapsed");
        toggleIcon.classList.remove("collapsed");
      }
    });

    const processHeader = document.querySelector(".process-header");
    if (processHeader) {
      processHeader.addEventListener("click", function (event) {
        if (
          event.target !== toggleProcessBtn &&
          !toggleProcessBtn.contains(event.target)
        ) {
          toggleProcessBtn.click();
        }
      });
    }
  }

  // Initialize button states
  updateAnalyseButtons();

  console.log("🔧 Cache debug functions available: debugCache(), clearCache()");
});
