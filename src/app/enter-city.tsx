import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

export default function EnterCity() {
  const { role, name } = useLocalSearchParams();
  const [city, setCity] = useState("");

  const continueToApp = () => {
    router.replace({
      pathname: "/main",
      params: { role, name, city: city.trim() },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Odakle si?</Text>
      <Text style={styles.subtitle}>
        Unesi grad da te dodamo u odgovarajući chat
      </Text>

      <TextInput
        style={styles.input}
        placeholder="npr. Beograd, Zlatibor, Novi Sad..."
        value={city}
        onChangeText={setCity}
        autoFocus
      />

      <Pressable style={styles.button} onPress={continueToApp}>
        <Text style={styles.buttonText}>
          {city.trim() ? "Nastavi" : "Preskoči"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#f5f5f5",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    color: "#666",
    marginBottom: 24,
    textAlign: "center",
  },
  input: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 20,
  },
  button: {
    backgroundColor: "#007bff",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
});
