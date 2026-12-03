import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

export default function Login() {
  const { role } = useLocalSearchParams();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  const handleSubmit = () => {
    const userName = name || email.split("@")[0];

    router.replace({
      pathname: "/enter-city",
      params: { role, name: userName },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{isLogin ? "Prijava" : "Registracija"}</Text>
      <Text style={styles.role}>Uloga: {role}</Text>

      {!isLogin && (
        <>
          <Text style={styles.label}>Ime</Text>
          <TextInput
            style={styles.input}
            placeholder="Unesi ime"
            value={name}
            onChangeText={setName}
          />
        </>
      )}

      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        placeholder="Unesi email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />

      <Text style={styles.label}>Lozinka</Text>
      <TextInput
        style={styles.input}
        placeholder="Unesi lozinku"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <Pressable style={styles.button} onPress={handleSubmit}>
        <Text style={styles.buttonText}>
          {isLogin ? "Prijavi se" : "Registruj se"}
        </Text>
      </Pressable>

      <Pressable onPress={() => setIsLogin(!isLogin)}>
        <Text style={styles.switch}>
          {isLogin ? "Nemaš nalog? Registruj se" : "Već imaš nalog? Prijavi se"}
        </Text>
      </Pressable>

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
