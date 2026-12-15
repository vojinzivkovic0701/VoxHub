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

export default function EnterCity() {
  const { role, name, email } = useLocalSearchParams();
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);

  const continueToApp = async () => {
    const cityValue = city.trim();

    // Ako je unet grad → sačuvaj ga u bazu
    if (cityValue && email) {
      setLoading(true);
      try {
        const response = await fetch("http://localhost:5000/update-city", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email,
            city: cityValue,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          Alert.alert("Greška", data.error || "Nije uspelo čuvanje grada");
          setLoading(false);
          return;
        }
      } catch (err) {
        Alert.alert("Greška", "Ne mogu da se povežem sa serverom");
        console.error(err);
        setLoading(false);
        return;
      } finally {
        setLoading(false);
      }
    }

    // Idi dalje u aplikaciju
    router.replace({
      pathname: "/main",
      params: {
        role,
        name,
        email,
        city: cityValue || "",
      },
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

      <Pressable
        style={[styles.button, loading && { opacity: 0.6 }]}
        onPress={continueToApp}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.buttonText}>
            {city.trim() ? "Nastavi" : "Preskoči"}
          </Text>
        )}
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
