import api from "../../services/api";

export const registerFcmToken = (token: string) => {
  return api.post("/user/fcm-token", { token }).then((res) => res.data);
};
