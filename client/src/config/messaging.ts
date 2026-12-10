import { getMessaging, isSupported, getToken } from "firebase/messaging";
import app from "./firebase";

export const getFirebaseMessaging = async () => {
  const supported = await isSupported();

  if (!supported) {
    console.warn("Firebase Messaging is not supported");
    return null;
  }

  return getMessaging(app);
};

export const generateFCMToken = async (
  requestPermission = false,
): Promise<string | null> => {
  try {
    const messaging = await getFirebaseMessaging();

    if (!messaging) return null;

    let permission = Notification.permission;

    // Request permission only when explicitly requested.
    if (permission === "default" && requestPermission) {
      permission = await Notification.requestPermission();
    }

    if (permission !== "granted") {
      console.log("Notification permission not granted");
      return null;
    }

    await navigator.serviceWorker.register("/firebase-messaging-sw.js");

    const registration = await navigator.serviceWorker.ready;

    const token = await getToken(messaging, {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      console.log("No FCM registration token available");
      return null;
    }

    console.log("FCM token generated successfully");

    return token;
  } catch (error) {
    console.error("Error generating FCM token:", error);
    return null;
  }
};
