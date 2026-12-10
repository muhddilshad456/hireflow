import { initializeApp, cert, getApps } from "firebase-admin/app";
import type { ServiceAccount } from "firebase-admin";

import serviceAccount from "../../config/hireflow-development-firebase-adminsdk-fbsvc-ae75633f03.json";

const firebaseApp =
  getApps().length === 0
    ? initializeApp({
        credential: cert(serviceAccount as ServiceAccount),
      })
    : getApps()[0];

export default firebaseApp;
