export const AUTH_MESSAGES = {
  LOGIN_SUCCESS: "Login successful",
  LOGIN_FAILED: "Invalid email or password",
  LOGOUT_SUCCESS: "Logout successful",
  UNAUTHORIZED: "Unauthorized access",
  TOKEN_EXPIRED: "Session expired, please login again",

  // Google authentication
  GOOGLE_LOGIN_STARTED: "Google login process started",
  GOOGLE_EMAIL_MISSING: "Email not provided by Google",
  GOOGLE_EMAIL_NOT_VERIFIED: "Google email is not verified",
  GOOGLE_ACCOUNT_ALREADY_EXISTS:
    "An account with this email already exists. Please login using your email and password.",
  GOOGLE_LOGIN_BLOCKED: "Your account has been blocked",
  GOOGLE_LOGIN_SUCCESS: "Google login successful",
  GOOGLE_USER_FETCHED: "Google user fetched.",
  GOOGLE_SIGNUP: "Google signup",
  GOOGLE_LOGIN: "Google login",

  // Password change
  PASSWORD_CHANGE_SUCCESS: "Password changed successfully",
  PASSWORD_CHANGE_FAILED: "Failed to change password",
  PASSWORD_INCORRECT: "Current password is incorrect",

  // Email change
  EMAIL_CHANGE_SUCCESS: "Email updated successfully",
  EMAIL_CHANGE_FAILED: "Failed to update email",
  EMAIL_ALREADY_EXISTS: "Email already in use",
  EMAIL_VERIFICATION_SENT: "Verification email sent",
  EMAIL_VERIFIED_SUCCESS: "Email verified successfully",
  INVALIED_EMAIL_CHANGE: "Invalid email change request",
};
