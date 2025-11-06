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
 * @file Video element detector for the VCSG framework.
 */

class VideoElementDetector {
  static lastDetectedVideo = null;

  /**
   * Returns a valid <video> element that is ready to use.
   * If multiple are found, the largest one is returned.
   * Dispatches a "video-detected" event on the window if successful.
   * @param {string|?HTMLVideoElement=} target - Selector or direct video element.
   * @return {?HTMLVideoElement}
   */
  static getVideoElement(target = "video") {
    let selectedVideo = null;

    if (target instanceof HTMLVideoElement) {
      if (target.readyState >= 2) {
        selectedVideo = target;
      }
    } else {
      const videos = [...document.querySelectorAll(target || "video")].filter(
        (v) => v.readyState >= 2 && v.offsetWidth > 0 && v.offsetHeight > 0
      );

      if (videos.length === 1) {
        selectedVideo = videos[0];
      } else if (videos.length > 1) {
        selectedVideo = videos.reduce((largest, current) => {
          const areaCurrent = current.offsetWidth * current.offsetHeight;
          const areaLargest = largest.offsetWidth * largest.offsetHeight;
          return areaCurrent > areaLargest ? current : largest;
        });
      }
    }

    if (
      selectedVideo &&
      selectedVideo !== VideoElementDetector.lastDetectedVideo
    ) {
      VideoElementDetector.lastDetectedVideo = selectedVideo;

      // Log & event only if it's a new video element
      window.dispatchEvent(
        new CustomEvent("video-detected", {
          detail: { video: selectedVideo },
        })
      );
      console.info(
        "[VCSG] New video element detected and ready.",
        selectedVideo
      );
    }

    return selectedVideo;
  }
}

export { VideoElementDetector };
