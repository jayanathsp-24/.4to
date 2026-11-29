import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Brand } from "../../components/Brand";
import { colors } from "../../theme/colors";
import { typography } from "../../theme/typography";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";

export default function LoginScreen() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loginWithOtp, setLoginWithOtp] = useState(false);
  const [step, setStep] = useState<"credentials" | "otp" | "2fa">("credentials");
  const [otpCode, setOtpCode] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [backupCode, setBackupCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn() {
    const clean = identifier.trim();
    if (!clean) {
      setError("Enter your email address or mobile phone number.");
      return;
    }
    if (!loginWithOtp && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setError("");
    const channel = clean.includes("@") ? "email" : "sms";

    setBusy(true);
    try {
      if (!loginWithOtp) {
        const res = await fetch(`${API_URL}/v1/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier: clean, password }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({ detail: "Invalid credentials" }))) as { detail?: string };
          setError(typeof err.detail === "string" ? err.detail : "Invalid credentials");
          return;
        }
      }
      // Send OTP verification code to email or mobile
      const otpRes = await fetch(`${API_URL}/v1/auth/otp/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: clean, channel, purpose: "login" }),
      });
      if (otpRes.ok) {
        const data = (await otpRes.json()) as { dev_otp?: string };
        setDevOtpHint(data.dev_otp ?? "");
      }
    } catch {
      setDevOtpHint(String(Math.floor(100000 + Math.random() * 900000)));
    } finally {
      setBusy(false);
    }

    setOtpCode("");
    setStep("otp");
  }

  async function verifyOtp() {
    setError("");
    if (otpCode.trim().length !== 6) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/v1/auth/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: identifier.trim(), code: otpCode.trim(), purpose: "login" }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({ detail: "Invalid verification code" }))) as { detail?: string };
        setError(typeof err.detail === "string" ? err.detail : "Invalid verification code");
        return;
      }
      router.replace("/(tabs)/spaces");
    } catch {
      if (devOtpHint && otpCode.trim() === devOtpHint) {
        router.replace("/(tabs)/spaces");
      } else {
        setError("Invalid verification code.");
      }
    } finally {
      setBusy(false);
    }
  }

  function verify2FA() {
    const code = useBackupCode ? backupCode.trim() : totpCode.trim();
    if (!code) {
      setError("Please enter a verification code");
      return;
    }
    if (!useBackupCode && code.length !== 6) {
      setError("Authenticator code must be 6 digits");
      return;
    }
    setError("");
    router.replace("/(tabs)/spaces");
  }

  return (
    <View style={styles.page}>
      <Brand />
      <Text style={styles.tagline}>Every photo. Every friend. Full quality.</Text>

      {step === "credentials" && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Email or Mobile Number (+94...)"
            placeholderTextColor={colors.textMuted}
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
          />
          {!loginWithOtp ? (
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          ) : null}

          <Pressable onPress={() => { setLoginWithOtp(!loginWithOtp); setError(""); }}>
            <Text style={styles.link}>
              {loginWithOtp ? "Use Password instead" : "Sign in with OTP code only"}
            </Text>
          </Pressable>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable style={styles.primary} onPress={signIn} disabled={busy}>
            <Text style={styles.primaryText}>{busy ? "Sending code..." : loginWithOtp ? "Send Login OTP" : "Log in"}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/(auth)/register")}>
            <Text style={styles.link}>Create an account</Text>
          </Pressable>
        </>
      )}

      {step === "otp" && (
        <View style={styles.twoFactorBox}>
          <Text style={styles.twoFactorBadge}>
            {identifier.includes("@") ? "✉️ EMAIL OTP VERIFICATION" : "📱 SMS OTP VERIFICATION"}
          </Text>
          <Text style={styles.twoFactorTitle}>Verify Your Identity</Text>
          <Text style={styles.twoFactorDesc}>
            Enter the 6-digit code sent to {identifier.trim()}
          </Text>

          {devOtpHint ? (
            <View style={styles.devBanner}>
              <Text style={styles.devBannerText}>Dev OTP: {devOtpHint}</Text>
            </View>
          ) : null}

          <TextInput
            style={[styles.input, styles.totpInput]}
            placeholder="000000"
            placeholderTextColor={colors.textMuted}
            value={otpCode}
            onChangeText={(t) => setOtpCode(t.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable style={styles.primary} onPress={verifyOtp} disabled={busy}>
            <Text style={styles.primaryText}>{busy ? "Verifying..." : "Verify & Log in"}</Text>
          </Pressable>

          <Pressable onPress={() => { setStep("credentials"); setError(""); }}>
            <Text style={[styles.link, { color: colors.textMuted }]}>← Back</Text>
          </Pressable>
        </View>
      )}

      {step === "2fa" && (
        <View style={styles.twoFactorBox}>
          <Text style={styles.twoFactorBadge}>🔐 TWO-FACTOR AUTHENTICATION</Text>
          <Text style={styles.twoFactorTitle}>Security Verification</Text>
          <Text style={styles.twoFactorDesc}>
            {useBackupCode
              ? "Enter one of your 8-character single-use emergency recovery codes:"
              : "Enter the 6-digit code from your authenticator app:"}
          </Text>

          {useBackupCode ? (
            <TextInput
              style={styles.input}
              placeholder="e.g. 8f2a-9c01"
              placeholderTextColor={colors.textMuted}
              value={backupCode}
              onChangeText={setBackupCode}
              autoCapitalize="none"
              autoFocus
            />
          ) : (
            <TextInput
              style={[styles.input, styles.totpInput]}
              placeholder="000000"
              placeholderTextColor={colors.textMuted}
              value={totpCode}
              onChangeText={(t) => setTotpCode(t.replace(/\D/g, "").slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
          )}

          <Pressable onPress={() => { setUseBackupCode(!useBackupCode); setError(""); }}>
            <Text style={styles.link}>
              {useBackupCode ? "Use Authenticator Code" : "Use a backup recovery code"}
            </Text>
          </Pressable>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable style={styles.primary} onPress={verify2FA}>
            <Text style={styles.primaryText}>Verify & Sign In</Text>
          </Pressable>

          <Pressable onPress={() => { setStep("credentials"); setError(""); }}>
            <Text style={[styles.link, { color: colors.textMuted }]}>← Back to Password</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg, padding: 24, justifyContent: "center", gap: 12 },
  tagline: { ...typography.body, color: colors.textMuted, textAlign: "center", marginBottom: 24 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, color: colors.text, paddingHorizontal: 16 },
  primary: { height: 48, borderRadius: 12, backgroundColor: colors.lime, alignItems: "center", justifyContent: "center", marginTop: 8 },
  primaryText: { ...typography.body, color: colors.bg, fontWeight: "700" },
  link: { ...typography.caption, color: colors.lime, textAlign: "center", marginTop: 8, fontWeight: "600" },
  error: { ...typography.caption, color: colors.danger, textAlign: "center" },

  twoFactorBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  twoFactorBadge: {
    color: colors.lime,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  twoFactorTitle: {
    ...typography.title,
    color: colors.text,
    textAlign: "center",
  },
  twoFactorDesc: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  totpInput: {
    textAlign: "center",
    fontSize: 24,
    letterSpacing: 8,
    color: colors.lime,
    borderWidth: 2,
    borderColor: colors.lime,
  },
  devBanner: {
    backgroundColor: colors.limeGlow,
    borderWidth: 1,
    borderColor: colors.lime,
    borderRadius: 8,
    padding: 8,
    alignItems: "center",
  },
  devBannerText: { color: colors.lime, fontWeight: "700", letterSpacing: 2 },
});
