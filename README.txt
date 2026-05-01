# Hand Gesture Recognition Web App

This project is a web-based hand gesture recognition system developed as part of the **Internet Technology** course.  
It uses the device camera to detect hand landmarks and recognize simple gestures in real time.

## 📌 Project Overview

The main purpose of this project is to demonstrate how hand gesture recognition can be implemented directly in a web browser using JavaScript and MediaPipe.

The system captures video from the webcam, detects the user's hand, tracks hand landmarks, and identifies predefined gestures. This kind of system can be used for smart home control, contactless interaction, accessibility tools, and simple gesture-based applications.

## ✨ Features

- Real-time webcam hand tracking
- Hand landmark detection using MediaPipe
- Gesture recognition from hand movements
- Responsive web interface
- Separated frontend files:
  - `index.html`
  - `style.css`
  - `app.js`
  - `mediapipe.js`
- Can run locally using a simple HTTP server

## 🛠️ Technologies Used

- HTML5
- CSS3
- JavaScript
- MediaPipe Hands
- Web Camera API
- Python HTTP Server for local testing

## 📁 Project Structure

```bash
project-folder/
│
├── index.html
├── style.css
├── app.js
├── mediapipe.js
├── game.js
└── README.md
