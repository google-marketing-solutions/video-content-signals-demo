# Video Content Signals Demo (Concept)

**This repository is a conceptual demo and does not represent a finished product. It is intended solely to illustrate how a solution for extracting and classifying video content signals could be implemented.**

## Overview

This project demonstrates a possible approach for extracting, analyzing, and classifying frames from a video on the client side. The goal is to conceptually show how video content signals can be generated and mapped to advertising categories.

## Key Steps

1. **Frame Extraction:**
   Extract a single frame from a video directly in the browser (client-side).

2. **Frame Analysis:**
   Analyze the extracted frame for brightness, color distribution, and points of interest (POI).

3. **Classification:**
   Use MobileNet to classify the frame and obtain content labels.

4. **IAB Category Mapping:**
   Map the classification results to an IAB category using statistical methods.

5. **Integration Example:**
   Demonstrate how the resulting IAB category could be sent as a Publisher Provided Signal (PPS) to Google AdManager.

For detailed documentation and background, please visit the project Wiki.

## Disclaimer

- This is a **conceptual demo** for educational and prototyping purposes only.
- It is **not** intended for production use.
- The implementation is simplified and may not cover all edge cases or privacy requirements.
- There is **no affiliation with or endorsement by Google or the IAB**.

## Target Audience

Developers, product managers, and researchers interested in exploring automated
video content classification and advertising signal.
