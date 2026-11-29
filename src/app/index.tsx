import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

export default function Welcome() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to VoxHub</Text>

      <View style={styles.cards}>
        <Pressable
          style={({ hovered }) => [styles.card, hovered && styles.cardHover]}
          onPress={() =>
            router.push({ pathname: "/login", params: { role: "Vlasnik" } })
          }
        >
          <Text style={styles.cardTitle}>Vlasnik</Text>
          <Text style={styles.cardSubtitle}>Izdajem apartman</Text>
        </Pressable>

        <Pressable
          style={({ hovered }) => [styles.card, hovered && styles.cardHover]}
          onPress={() =>
            router.push({ pathname: "/login", params: { role: "Turista" } })
          }
        >
          <Text style={styles.cardTitle}>Turista</Text>
          <Text style={styles.cardSubtitle}>Tražim smeštaj</Text>
        </Pressable>

        <Pressable
          style={({ hovered }) => [styles.card, hovered && styles.cardHover]}
          onPress={() =>
            router.push({ pathname: "/login", params: { role: "Radnik" } })
          }
        >
          <Text style={styles.cardTitle}>Radnik</Text>
          <Text style={styles.cardSubtitle}>Majstor / Čistač</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
    padding: 20,
  },
  title: {
    fontSize: 36,
    fontWeight: "bold",
    marginBottom: 50,
    color: "#333",
  },
  cards: {
    flexDirection: "row",
    gap: 20,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  card: {
    width: 180,
    height: 180,
    backgroundColor: "white",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#333",
    justifyContent: "center",
    alignItems: "center",
    padding: 10,
  },
  cardHover: {
    transform: [{ translateY: -8 }],
    borderColor: "#007bff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 8,
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
});
