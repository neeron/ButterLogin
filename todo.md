# ButterLogin — Missing Flows Plan

This document catalogues authentication flows present in the official Zitadel reference login UI
(`https://github.com/zitadel/zitadel/tree/main/apps/login`) that ButterLogin does not yet implement,
along with the policy/settings gates that control whether each flow should be shown.

---

## Flows to Implement

### 1. User Registration

**Reference route:** `/register`  
**Policy gate:** `loginSettings.allowRegister === true` AND `loginSettings.allowLocalAuthentication === true`  
IDP-only registration is still shown when `allowExternalIdp === true` even if `allowRegister` is false.

#### What it does
1. Collects first name, last name, email (+ optional phone), and password.
2. Reads `getPasswordComplexitySettings` to enforce password rules client-side.
3. Reads `getLegalAndSupportSettings` to show ToS / privacy policy checkbox.
4. On submit → calls `UserService.AddHumanUser` (v2 REST: `POST /v2/users/human`).
5. On success → redirects to `/verify?loginName=...&requestId=...` to verify email.

**Sub-route:** `/register/password` — step 2 when email is collected first  
**Query params:** `firstname`, `lastname`, `email`, `organization`, `requestId`

---

### 2. Email / Invite Verification

**Reference route:** `/verify`  
**Policy gate:** Always needed after registration or invite. No explicit policy flag — triggered by Zitadel sending a verification code to the user's email.

#### What it does
1. User arrives with `?loginName=...&code=...&userId=...` (from email link) OR enters the code manually.
2. Calls `UserService.VerifyEmail` (v2: `POST /v2/users/{userId}/email/verify`).
3. On success → redirects to `/password/set` (to set initial password) or `/mfa/set` if MFA is required.

**Sub-route:** `/verify/success` — confirmation page  
**Query params:** `userId`, `loginName`, `code`, `organization`, `requestId`, `invite` (`"true"` for invite flows)

---

### 3. MFA Setup Prompt (Forced)

**Reference route:** `/mfa/set`  
**Policy gate:** `loginSettings.forceMfa === true` OR `loginSettings.forceMfaLocalOnly === true` — Zitadel returns an `interaction_required` error when finalizing the session if MFA isn't set up.

#### What it does
1. User has authenticated with first factor but has no second factor configured and the policy requires one.
2. Shows a list of available second-factor types the user can enroll (filtered by `loginSettings.secondFactors`):
   - TOTP (time-based authenticator)
   - U2F / security key
   - OTP via SMS
   - OTP via email
3. User selects one → redirects to the appropriate setup sub-flow.

**Query params:** `loginName`, `sessionId`, `requestId`, `organization`, `force` (`"true"`), `checkAfter`

---

### 4. TOTP (Authenticator App) Setup

**Reference route:** `/otp/time-based/set` (param: `method=time-based`)  
Also covers SMS OTP at `/otp/sms/set` and Email OTP at `/otp/email/set`  
**Policy gate:** `loginSettings.secondFactors` includes `SecondFactorType.OTP` / `OTP_SMS` / `OTP_EMAIL`

#### What it does
1. For **TOTP**: Calls `UserService.AddTOTPGenerator` (v2: `POST /v2/users/{userId}/totp`) → receives a secret and QR code URI to display.
2. User scans QR code in authenticator app, enters 6-digit code to verify.
3. Calls `UserService.VerifyTOTPRegistration` (v2: `POST /v2/users/{userId}/totp/verify`).
4. For **OTP SMS**: Calls to add phone number + verify code delivered by SMS.
5. For **OTP Email**: Calls to trigger email delivery + verify code.
6. On success → redirects to continue the OIDC flow.

**Query params:** `loginName`, `sessionId`, `requestId`, `organization`

---

### 5. OTP SMS / Email Verification (Login Second Factor)

**Reference route:** `/otp/[method]` where method is `sms` or `email`  
**Policy gate:** User has OTP SMS or email configured as a second factor

#### What it does
1. Triggers sending of a one-time code to the user's phone or email.
2. User enters the 6-digit code.
3. Calls `SessionService.SetSession` with `checks.otpSms` or `checks.otpEmail`.
4. On success → finalizes the OIDC session.

**Query params:** `loginName`, `sessionId`, `requestId`, `organization`, `code` (pre-filled from email link)

---

### 6. U2F / Security Key (Hardware Key) Login

**Reference route:** `/u2f`  
**Policy gate:** `loginSettings.secondFactors` includes `SecondFactorType.U2F`  
The reference reuses the same `LoginPasskey` component but with `userVerificationRequirement = discouraged` (second factor, not passwordless).

#### What it does
1. Triggers a WebAuthn assertion ceremony for a registered U2F/security key.
2. Calls `SessionService.SetSession` with `challenges.webAuthN` (challenge phase).
3. Browser performs the ceremony.
4. Calls `SessionService.SetSession` with `checks.webAuthN` (verify phase).
5. On success → finalizes the OIDC session.

**Query params:** `loginName`, `sessionId`, `requestId`, `organization`

---

### 7. U2F / Security Key Setup

**Reference route:** `/u2f/set`  
**Policy gate:** `loginSettings.secondFactors` includes `SecondFactorType.U2F`

#### What it does
1. Calls `UserService.RegisterU2F` (v2: `POST /v2/users/{userId}/u2f`) → receives WebAuthn registration options.
2. Browser performs the registration ceremony.
3. Calls `UserService.VerifyU2FRegistration` (v2: `POST /v2/users/{userId}/u2f/verify`).
4. On success → redirects back to MFA setup or login finalization.

---

### 8. Choose MFA Method to Verify (MFA Picker)

**Reference route:** `/mfa`  
**Policy gate:** User has multiple second factors configured; triggered when Zitadel indicates MFA is required.

#### What it does
1. Lists all second factors the user has registered (TOTP, U2F, OTP-SMS, OTP-email).
2. User selects which one to use.
3. Redirects to the relevant verification route (`/otp/time-based`, `/otp/sms`, `/otp/email`, `/u2f`).

**Query params:** `loginName`, `sessionId`, `requestId`, `organization`

---

### 9. Choose Authenticator to Set Up (First-Factor Setup)

**Reference route:** `/authenticator/set`  
**Policy gate:** Triggered post-registration or on invite when no authenticator is configured yet. Shows options based on `loginSettings`.

#### What it does
1. Presents the available *first-factor* authenticators the user can enroll:
   - Password
   - Passkey
   - Linked IDP (link an existing social account)
2. Also shows IDP linking options if `loginSettings.allowExternalIdp`.
3. Before showing, verifies the user's email is verified (redirects to `/verify` if not).

**Query params:** `loginName`, `sessionId`, `requestId`, `organization`

---

### 10. Device Authorization Flow (OAuth 2.0 Device Code)

**Reference routes:** `/device` → `/device/consent` → `/signedin`  
**Policy gate:** Client application has device authorization enabled in Zitadel console.

#### What it does
1. **`/device?user_code=...`** — user enters or confirms the `user_code` displayed on their TV/CLI device.
2. Calls `OIDCService.GetDeviceAuthorizationRequest` to look up the pending request.
3. Redirects to `/device/consent` showing which app is requesting access and what scopes.
4. User approves → calls `OIDCService.CompleteDeviceAuthorization` with the current session.
5. **`/signedin`** — shows "You can close this window" confirmation; the device polls and completes.

---

## Policy Settings Reference

The following Zitadel settings APIs control feature availability. ButterLogin should call these (cached per request) to conditionally show/hide flows:

| Setting | API | Key fields | Status |
| --- | --- | --- | --- |
| Legal & Support | `SettingsService.GetLegalAndSupportSettings` | `tosLink`, `privacyPolicyLink` — required for registration | Not yet wired |

---

## Implementation Priority

| Priority | Flow | Complexity |
| --- | --- | --- |
| 🟡 Medium | Email verification (`/verify`) | Medium |
| 🟡 Medium | User registration (`/register`) | Medium-High |
| 🟡 Medium | MFA setup prompt (`/mfa/set`) | Medium |
| 🟡 Medium | TOTP setup (`/otp/time-based/set`) | Medium |
| 🟡 Medium | OTP SMS/Email second factor (`/otp/[method]`) | Medium |
| 🟡 Medium | MFA method picker (`/mfa`) | Low |
| 🟠 Lower | U2F verification + setup (`/u2f`, `/u2f/set`) | Medium |
| 🟠 Lower | Authenticator setup picker (`/authenticator/set`) | Low |
| 🔵 Optional | Device authorization (`/device`, `/device/consent`) | High |
