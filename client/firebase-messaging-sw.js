importScripts(
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js",
);

importScripts(
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js",
);

firebase.initializeApp(__FIREBASE_CONFIG__);

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log("Received FCM payload:", payload);

  const notificationTitle = payload.data?.title || "HireFlow";

  const notificationOptions = {
    body: payload.data?.body || "",
    icon: "/favicon.ico",
    data: payload.data || {},
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
