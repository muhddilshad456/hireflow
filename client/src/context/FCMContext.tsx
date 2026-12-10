import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../redux/store/store";
import { generateFCMToken } from "../config/messaging";
import { registerFcmToken } from "../api/user/fcmApi";

interface FCMContextValue {
  fcmToken: string | null;
  enableNotifications: () => Promise<string | null>;
}

const FCMContext = createContext<FCMContextValue | null>(null);

export const FCMProvider = ({ children }: { children: ReactNode }) => {
  const accessToken = useSelector((state: RootState) => state.auth.token);

  const [fcmToken, setFcmToken] = useState<string | null>(null);

  // Automatically register token after login
  useEffect(() => {
    const registerToken = async () => {
      if (!accessToken || Notification.permission !== "granted") {
        return;
      }

      const token = await generateFCMToken();

      if (!token) return;

      await registerFcmToken(token);
      setFcmToken(token);

      console.log("FCM token registered automatically");
    };

    registerToken();
  }, [accessToken]);

  // Manual registration when user clicks Enable Notifications
  const enableNotifications = useCallback(async () => {
    if (!accessToken) {
      console.warn("Please login first");
      return null;
    }

    const token = await generateFCMToken(true);

    if (!token) return null;

    await registerFcmToken(token);
    setFcmToken(token);

    return token;
  }, [accessToken]);

  return (
    <FCMContext.Provider value={{ fcmToken, enableNotifications }}>
      {children}
    </FCMContext.Provider>
  );
};

export const useFCM = () => {
  const context = useContext(FCMContext);

  if (!context) {
    throw new Error("useFCM must be used inside FCMProvider");
  }

  return context;
};
