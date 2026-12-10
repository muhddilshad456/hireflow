import { getMessaging } from "firebase-admin/messaging";
import firebaseApp from "../../config/firebase";

export const sendPushNotification = async (
  token: string,
  title: string,
  body: string,
): Promise<void> => {
  try {
    await getMessaging(firebaseApp).send({
      token,
      notification: {
        title,
        body,
      },
    });

    console.log("Push notification sent successfully");
  } catch (error) {
    console.error("Failed to send push notification:", error);
    throw error;
  }
};
