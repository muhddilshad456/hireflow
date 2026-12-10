importScripts(
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js",
);

importScripts(
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js",
);

firebase.initializeApp({
  apiKey: "AIzaSyD5u2PumvIVrLIKMA9X41U5eqZFRbj149c",
  authDomain: "hireflow-development.firebaseapp.com",
  projectId: "hireflow-development",
  storageBucket: "hireflow-development.firebasestorage.app",
  messagingSenderId: "370504369649",
  appId: "1:370504369649:web:e5ef5dabfdacb0fbb83050",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notificationTitle = payload.notification?.title || "HireFlow";

  const notificationOptions = {
    body: payload.notification?.body || "",
    icon: "/favicon.ico",
    data: payload.data || {},
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
