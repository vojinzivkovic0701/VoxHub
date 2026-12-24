import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { apiFetch, setSession } from "../lib/api";

export default function Login() {
  const { role } = useLocalSearchParams();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [waitingVerification, setWaitingVerification] = useState(false);
  const [showCityInput, setShowCityInput] = useState(false);
  const [city, setCity] = useState("");
  const [pendingUser, setPendingUser] = useState<any>(null);

  const handleSubmit = async () => {
    if (!email || !password) {
      Alert.alert("Greška", "Unesi email i lozinku");
      return;
    }

    setLoading(true);

    try {
      const endpoint = isLogin ? "/login" : "/register";

      const response = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          name: name || email.split("@")[0],
          role,
          city: city || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        Alert.alert("Greška", data.error || "Nešto nije u redu");
        setLoading(false);
        return;
      }

      if (isLogin) {
        setSession(data);
        const roles: string[] = data.user.roles || [];
        const selectedRole = (role as string)?.toLowerCase() || "turista";

        const finalRole = roles.includes(selectedRole)
          ? selectedRole
          : roles[0] || selectedRole;

        router.replace({
          pathname: "/main",
          params: {
            role: finalRole,
            roles: JSON.stringify(roles),
            name: data.user.name,
            email: data.user.email,
            userId: data.user.id,
          },
        });
      } else {
        setWaitingVerification(true);
        Alert.alert(
          "Registracija uspešna",
          "Poslali smo ti mejl. Otvori ga, klikni na link za verifikaciju, pa se vrati ovde i klikni 'Nastavi'."
        );
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Greška", "Server nije dostupan");
    } finally {
      setLoading(false);
    }
  };

  const continueAfterVerification = async () => {
    setLoading(true);
    try {
      const response = await apiFetch(`/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        Alert.alert("Greška", data.error || "Još nije verifikovan");
        setLoading(false);
        return;
      }

      setSession(data);
      const roles: string[] = data.user.roles || [];
      if (roles.includes("turista") || roles.includes("vlasnik")) {
        setPendingUser(data.user);
        setShowCityInput(true);
        setWaitingVerification(false);
      } else {
        goToMain(data.user);
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Greška", "Server nije dostupan");
    } finally {
      setLoading(false);
    }
  };

  const saveCityAndContinue = async () => {
    if (city.trim() && pendingUser) {
      try {
        await apiFetch(`/update-city`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            city: city.trim(),
          }),
        });
      } catch (e) {
        console.log("Greška pri čuvanju grada");
      }
    }
    goToMain(pendingUser);
  };

  const goToMain = (user: any) => {
    const roles: string[] = user.roles || [];
    const selectedRole = (role as string)?.toLowerCase() || "turista";
    const finalRole = roles.includes(selectedRole)
      ? selectedRole
      : roles[0] || selectedRole;

    router.replace({
      pathname: "/main",
      params: {
        role: finalRole,
        roles: JSON.stringify(roles),
        name: user.name,
        email: user.email,
        userId: user.id,
      },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{isLogin ? "Prijava" : "Registracija"}</Text>
      <Text style={styles.role}>Uloga: {role}</Text>

      {!isLogin && !showCityInput && (
        <>
          <Text style={styles.label}>Ime</Text>
          <TextInput
            style={styles.input}
            placeholder="Unesi ime"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Grad</Text>
          <TextInput
            style={styles.input}
            placeholder="npr. Zlatibor, Beograd..."
            value={city}
            onChangeText={setCity}
          />
        </>
      )}

      {!showCityInput && (
        <>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="Unesi email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.label}>Lozinka</Text>
          <TextInput
            style={styles.input}
            placeholder="Unesi lozinku"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </>
      )}

      {showCityInput && (
        <View style={{ marginTop: 10 }}>
          <Text style={styles.label}>Odakle si?</Text>
          <TextInput
            style={styles.input}
            placeholder="npr. Zlatibor, Beograd..."
            value={city}
            onChangeText={setCity}
          />
          <Pressable style={styles.button} onPress={saveCityAndContinue}>
            <Text style={styles.buttonText}>Nastavi</Text>
          </Pressable>
        </View>
      )}

      {!showCityInput && (
        <>
          {!waitingVerification ? (
            <Pressable
              style={[styles.button, loading && { opacity: 0.6 }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.buttonText}>
                  {isLogin ? "Prijavi se" : "Registruj se"}
                </Text>
              )}
            </Pressable>
          ) : (
            <Pressable
              style={[styles.button, { backgroundColor: "#28a745" }]}
              onPress={continueAfterVerification}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.buttonText}>
                  Verifikovao sam se, nastavi
                </Text>
              )}
            </Pressable>
          )}

          <Pressable onPress={() => setIsLogin(!isLogin)}>
            <Text style={styles.switch}>
              {isLogin
                ? "Nemaš nalog? Registruj se"
                : "Već imaš nalog? Prijavi se"}
            </Text>
          </Pressable>
        </>
      )}

      <Pressable onPress={() => router.replace("/")} style={styles.back}>
        <Text style={styles.backText}>← Nazad na početnu</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "#f5f5f5",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
  },
  role: {
    textAlign: "center",
    marginBottom: 30,
    color: "#666",
  },
  label: {
    fontWeight: "600",
    marginBottom: 6,
    marginLeft: 4,
  },
  input: {
    backgroundColor: "white",
    padding: 14,
    borderRadius: 8,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  button: {
    backgroundColor: "#007bff",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  buttonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
  switch: {
    textAlign: "center",
    marginTop: 20,
    color: "#007bff",
  },
  back: {
    marginTop: 30,
    alignItems: "center",
  },
  backText: {
    color: "#666",
  },
});
