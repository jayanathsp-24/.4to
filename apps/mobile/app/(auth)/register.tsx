import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Brand } from "../../components/Brand";
import { colors } from "../../theme/colors";
import { typography } from "../../theme/typography";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";

export default function RegisterScreen() {
  const [step, setStep] = useState<"form" | "otp">("form");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [otpTarget, setOtpTarget] = useState("");
  const [otpChannel, setOtpChannel] = useState<"sms" | "email">("sms");
  const [otpCode, setOtpCode] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const clean = username.trim().toLowerCase();
    if (!clean) {
      setUsernameStatus("idle");
      return;
    }
    if (!/^[a-z0-9_]{3,30}$/.test(clean)) {
      setUsernameStatus("invalid");
      return;
    }
    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/v1/users/check-username?u=${encodeURIComponent(clean)}`);
        if (res.ok) {
          const data = (await res.json()) as { available: boolean };
          setUsernameStatus(data.available ? "available" : "taken");
          return;
        }
      } catch {
        // Fallback when API is offline
      }
      setUsernameStatus(["alex", "maya", "sam", "liam"].includes(clean) ? "taken" : "available");
    }, 300);
    return () => clearTimeout(timer);
  }, [username]);

  async function submitRegistration() {
    setError("");
    const cleanUser = username.trim().toLowerCase();
    if (!displayName.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^[a-z0-9_]{3,30}$/.test(cleanUser)) {
      setError("Username must be 3–30 chars (letters, numbers, underscores).");
      return;
    }
    if (usernameStatus === "taken") {
      setError(`@${cleanUser} is already taken.`);
      return;
    }
    if (!email.trim() && !phone.trim()) {
      setError("Enter an email address or mobile phone number.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    const target = phone.trim() || email.trim();
    const channel: "sms" | "email" = phone.trim() ? "sms" : "email";
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          username: cleanUser,
          email: email.trim() || null,
          phone: phone.trim() || null,
          password,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({ detail: "Registration failed" }))) as { detail?: string };
        setError(typeof err.detail === "string" ? err.detail : "Registration failed");
        return;
      }
      const data = (await res.json()) as { dev_otps?: { sms?: string; email?: string } };
      setDevOtpHint((channel === "sms" ? data.dev_otps?.sms : data.dev_otps?.email) ?? "");
    } catch {
      // Offline dev fallback
      setDevOtpHint(String(Math.floor(100000 + Math.random() * 900000)));
    } finally {
      setBusy(false);
    }

    setOtpTarget(target);
    setOtpChannel(channel);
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
        body: JSON.stringify({ target: otpTarget, code: otpCode.trim(), purpose: "register" }),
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

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Brand />

      {step === "form" ? (
        <>
          <Text style={styles.title}>Create your account</Text>
          <TextInput
            style={styles.input}
            placeholder="Full name"
            placeholderTextColor={colors.textMuted}
            value={displayName}
            onChangeText={setDisplayName}
          />
          <TextInput
            style={styles.input}
            placeholder="Choose unique @username"
            placeholderTextColor={colors.textMuted}
            value={username}
            onChangeText={(v) => setUsername(v.replace("@", "").toLowerCase())}
            autoCapitalize="none"
          />
          {usernameStatus === "checking" ? <Text style={styles.muted}>Checking availability...</Text> : null}
          {usernameStatus === "available" ? <Text style={styles.available}>✓ @{username} is available</Text> : null}
          {usernameStatus === "taken" ? <Text style={styles.error}>✕ @{username} is already taken</Text> : null}
          {usernameStatus === "invalid" ? <Text style={styles.error}>3–30 chars: letters, numbers, or _</Text> : null}

          <TextInput
            style={styles.input}
            placeholder="Email address (optional if phone given)"
            placeholderTextColor={colors.textMuted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            placeholder="Mobile number e.g. +94771234567"
            placeholderTextColor={colors.textMuted}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <TextInput
            style={styles.input}
            placeholder="Password (8+ characters)"
            placeholderTextColor={colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable style={styles.primary} onPress={submitRegistration} disabled={busy}>
            <Text style={styles.primaryText}>{busy ? "Sending OTP..." : "Create Account & Verify"}</Text>
          </Pressable>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.link}>Already have an account?</Text>
          </Pressable>
        </>
      ) : (
        <View style={styles.otpCard}>
          <Text style={styles.otpBadge}>{otpChannel === "sms" ? "📱 SMS VERIFICATION" : "✉️ EMAIL VERIFICATION"}</Text>
          <Text style={styles.title}>Enter 6-Digit Code</Text>
          <Text style={styles.muted}>
            Sent to {otpTarget}
          </Text>
          {devOtpHint ? (
            <View style={styles.devBanner}>
              <Text style={styles.devBannerText}>Dev OTP: {devOtpHint}</Text>
            </View>
          ) : null}
          <TextInput
            style={[styles.input, styles.otpInput]}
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
            <Text style={styles.primaryText}>{busy ? "Verifying..." : "Verify & Continue"}</Text>
          </Pressable>
          <Pressable onPress={() => { setStep("form"); setError(""); }}>
            <Text style={[styles.link, { color: colors.textMuted }]}>← Back</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, backgroundColor: colors.bg, padding: 24, justifyContent: "center", gap: 12 },
  title: { ...typography.title, color: colors.text, textAlign: "center", marginVertical: 8 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, color: colors.text, paddingHorizontal: 16 },
  primary: { height: 48, borderRadius: 12, backgroundColor: colors.lime, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryText: { ...typography.body, color: colors.bg, fontWeight: "700" },
  link: { ...typography.body, color: colors.lime, textAlign: "center", marginTop: 10 },
  available: { ...typography.caption, color: colors.lime },
  muted: { ...typography.caption, color: colors.textMuted, textAlign: "center" },
  error: { ...typography.caption, color: colors.danger },
  otpCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20, gap: 12 },
  otpBadge: { color: colors.lime, fontSize: 11, fontWeight: "700", textAlign: "center", letterSpacing: 0.5 },
  otpInput: { textAlign: "center", fontSize: 24, letterSpacing: 8, color: colors.lime, borderWidth: 2, borderColor: colors.lime },
  devBanner: { backgroundColor: colors.limeGlow, borderWidth: 1, borderColor: colors.lime, borderRadius: 8, padding: 8, alignItems: "center" },
  devBannerText: { color: colors.lime, fontWeight: "700", letterSpacing: 2 },
});
