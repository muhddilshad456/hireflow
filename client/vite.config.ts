import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [
      react(),
      tailwindcss(),

      {
        name: "generate-firebase-service-worker",

        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url?.split("?")[0] !== "/firebase-messaging-sw.js") {
              return next();
            }

            try {
              const worker = fs
                .readFileSync(
                  path.resolve(process.cwd(), "firebase-messaging-sw.js"),
                  "utf-8",
                )
                .replace(
                  "__FIREBASE_CONFIG__",
                  JSON.stringify({
                    apiKey: env.VITE_FIREBASE_API_KEY,
                    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
                    projectId: env.VITE_FIREBASE_PROJECT_ID,
                    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
                    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
                    appId: env.VITE_FIREBASE_APP_ID,
                  }),
                );

              res.setHeader("Content-Type", "application/javascript");
              res.setHeader("Service-Worker-Allowed", "/");
              res.end(worker);
            } catch (error) {
              next(error);
            }
          });
        },

        closeBundle() {
          const worker = fs
            .readFileSync(
              path.resolve(process.cwd(), "firebase-messaging-sw.js"),
              "utf-8",
            )
            .replace(
              "__FIREBASE_CONFIG__",
              JSON.stringify({
                apiKey: env.VITE_FIREBASE_API_KEY,
                authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
                projectId: env.VITE_FIREBASE_PROJECT_ID,
                storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
                messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
                appId: env.VITE_FIREBASE_APP_ID,
              }),
            );

          fs.writeFileSync(
            path.resolve(process.cwd(), "dist/firebase-messaging-sw.js"),
            worker,
          );
        },
      },
    ],
  };
});
