import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

export default function Main() {
  const [apartmentsOpen, setApartmentsOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false);
  const [selectedApartment, setSelectedApartment] = useState({
    name: "Apartman Zlatibor",
    location: "Zlatibor",
    description: "Lep apartman u centru Zlatibora, blizu staza.",
  });
  const insets = useSafeAreaInsets();
  const { role, name } = useLocalSearchParams();

  return (
    <SafeAreaView style={styles.container}>
      {/* Left Sidebar */}
      {sidebarOpen && (
        <View style={styles.sidebar}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{name || "VoxHub"}</Text>
            <Text style={styles.headerRole}>{role || "Korisnik"}</Text>
            <Pressable
              onPress={() => setSidebarOpen(false)}
              style={styles.closeBtn}
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.sidebarContent}>
            {role !== "Turista" && (
              <>
                <Pressable onPress={() => setApartmentsOpen(!apartmentsOpen)}>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>🏠 Apartmani</Text>
                  </View>
                </Pressable>

                {apartmentsOpen && (
                  <View style={styles.items}>
                    <Pressable
                      onPress={() =>
                        setSelectedApartment({
                          name: "Apartman Zlatibor",
                          location: "Zlatibor",
                          description:
                            "Lep apartman u centru Zlatibora, blizu staza.",
                        })
                      }
                    >
                      <Text style={styles.item}>Apartman Zlatibor</Text>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        setSelectedApartment({
                          name: "Apartman Beograd",
                          location: "Beograd",
                          description: "Moderan apartman u centru Beograda.",
                        })
                      }
                    >
                      <Text style={styles.item}>Apartman Beograd</Text>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        setSelectedApartment({
                          name: "Studio Novi Sad",
                          location: "Novi Sad",
                          description: "Mali studio blizu Dunava.",
                        })
                      }
                    >
                      <Text style={styles.item}>Studio Novi Sad</Text>
                    </Pressable>
                  </View>
                )}

                <Pressable onPress={() => alert("Tiketi")}>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>🎫 Tiketi</Text>
                  </View>
                </Pressable>
              </>
            )}

            {(role === "Vlasnik" || role === "Radnik") && (
              <Pressable onPress={() => alert("#Radnici")}>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}># Radnici</Text>
                </View>
              </Pressable>
            )}

            <Pressable onPress={() => setChatOpen(!chatOpen)}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>💬 Chat</Text>
              </View>
            </Pressable>

            {chatOpen && (
              <View style={styles.items}>
                <Text style={styles.item}>Chat Zlatibor</Text>
                <Text style={styles.item}>Chat Beograd</Text>
                <Text style={styles.item}>Chat Novi Sad</Text>
              </View>
            )}

            {role === "Turista" && (
              <Pressable onPress={() => alert("Favorites")}>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>⭐ Favorites</Text>
                </View>
              </Pressable>
            )}

            <Pressable onPress={() => alert("Tech Support")}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>🛠️ Tech Support</Text>
              </View>
            </Pressable>
          </ScrollView>

          <Pressable style={styles.logout} onPress={() => router.replace("/")}>
            <Text style={styles.logoutText}>Odjavi se</Text>
          </Pressable>
        </View>
      )}

      {sidebarOpen && Platform.OS !== "web" && (
        <Pressable
          style={styles.overlay}
          onPress={() => setSidebarOpen(false)}
        />
      )}

      {!sidebarOpen && (
        <Pressable
          style={[styles.openBtn, { top: insets.top + 10 }]}
          onPress={() => setSidebarOpen(true)}
        >
          <Text style={styles.openText}>☰</Text>
        </Pressable>
      )}

      {/* Glavni sadržaj */}
      <View style={[styles.content, !sidebarOpen && { paddingLeft: 70 }]}>
        <Text style={styles.contentTitle}>Dobrodošao u VoxHub</Text>
        <Text>Ovde će ići search i sadržaj.</Text>

        {role === "Vlasnik" && Platform.OS !== "web" && (
          <Pressable
            onPress={() => setRightSidebarOpen(true)}
            style={{ marginTop: 20 }}
          >
            <Text style={{ color: "#007bff" }}>Otvori Right Sidebar</Text>
          </Pressable>
        )}
      </View>

      {/* Right Sidebar */}
      {role === "Vlasnik" && (Platform.OS === "web" || rightSidebarOpen) && (
        <View style={styles.rightSidebar}>
          <View>
            {Platform.OS !== "web" && (
              <Pressable
                onPress={() => setRightSidebarOpen(false)}
                style={styles.closeRight}
              >
                <Text style={[styles.closeText, { color: "black" }]}>✕</Text>
              </Pressable>
            )}

            <Text style={styles.rightTitle}>{selectedApartment.name}</Text>

            <Text style={styles.label}>Lokacija</Text>
            <Text style={styles.value}>{selectedApartment.location}</Text>

            <View style={styles.mapPlaceholder}>
              <Text>Mapa će biti ovde</Text>
            </View>

            <Text style={styles.label}>Opis</Text>
            <Text style={styles.value}>{selectedApartment.description}</Text>
          </View>

          <Pressable
            style={styles.detailsButton}
            onPress={() => alert("Otvara se pun prikaz apartmana")}
          >
            <Text style={styles.detailsButtonText}>Pogledaj detalje</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: "row",
  },
  sidebar: {
    width: 260,
    backgroundColor: "#1e1e1e",
    padding: 16,
    zIndex: 10,
  },
  header: {
    marginBottom: 20,
    position: "relative",
  },
  headerTitle: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold",
  },
  headerRole: {
    color: "#aaa",
    fontSize: 14,
  },
  closeBtn: {
    position: "absolute",
    right: 0,
    top: 0,
  },
  closeText: {
    color: "white",
    fontSize: 20,
  },
  sidebarContent: {
    flex: 1,
  },
  section: {
    backgroundColor: "#2a2a2a",
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  sectionTitle: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  items: {
    marginBottom: 15,
    paddingLeft: 10,
  },
  item: {
    color: "#ddd",
    paddingVertical: 8,
  },
  logout: {
    backgroundColor: "#ff4444",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  logoutText: {
    color: "white",
    fontWeight: "bold",
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.3)",
    zIndex: 5,
  },
  openBtn: {
    position: "absolute",
    left: 16,
    zIndex: 10,
    backgroundColor: "#1e1e1e",
    padding: 12,
    borderRadius: 10,
  },
  openText: {
    color: "white",
    fontSize: 24,
  },
  content: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    padding: 20,
  },
  contentTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 10,
  },
  rightSidebar: {
    width: 320,
    backgroundColor: "white",
    borderLeftWidth: 1,
    borderLeftColor: "#ddd",
    padding: 16,
    justifyContent: "space-between",
  },
  closeRight: {
    alignSelf: "flex-end",
    padding: 8,
    backgroundColor: "#eee",
    borderRadius: 20,
  },
  rightTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
  },
  label: {
    fontWeight: "600",
    marginTop: 12,
    color: "#555",
  },
  value: {
    fontSize: 16,
    marginTop: 4,
  },
  mapPlaceholder: {
    height: 150,
    backgroundColor: "#e0e0e0",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  detailsButton: {
    backgroundColor: "#007bff",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  detailsButtonText: {
    color: "white",
    fontWeight: "bold",
  },
});
