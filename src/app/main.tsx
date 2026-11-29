import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { Platform } from "react-native";

export default function Main() {
  const [apartmentsOpen, setApartmentsOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const insets = useSafeAreaInsets();
  const [chatOpen, setChatOpen] = useState(false);
  const { role, name } = useLocalSearchParams();

  return (
    <SafeAreaView style={styles.container}>
      {/* Sidebar */}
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
            {/* Apartmani + Tiketi - samo ako nije Turista */}
            {role !== "Turista" && (
              <>
                <Pressable onPress={() => setApartmentsOpen(!apartmentsOpen)}>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>🏠 Apartmani</Text>
                  </View>
                </Pressable>

                {apartmentsOpen && (
                  <View style={styles.items}>
                    <Text style={styles.item}>Apartman Zlatibor</Text>
                    <Text style={styles.item}>Apartman Beograd</Text>
                    <Text style={styles.item}>Studio Novi Sad</Text>
                  </View>
                )}

                <Pressable onPress={() => alert("Tiketi")}>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>🎫 Tiketi</Text>
                  </View>
                </Pressable>
              </>
            )}

            {/* Tech Support - svi */}
            <Pressable onPress={() => alert("Tech Support")}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>🛠️ Tech Support</Text>
              </View>
            </Pressable>

            {/* #Radnici - Vlasnik i Radnik */}
            {(role === "Vlasnik" || role === "Radnik") && (
              <Pressable onPress={() => alert("#Radnici")}>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}># Radnici</Text>
                </View>
              </Pressable>
            )}
            {/* Chat - svi */}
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

            {/* Favorites - samo Turista */}
            {role === "Turista" && (
              <Pressable onPress={() => alert("Favorites")}>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>⭐ Favorites</Text>
                </View>
              </Pressable>
            )}
          </ScrollView>

          <Pressable style={styles.logout} onPress={() => router.replace("/")}>
            <Text style={styles.logoutText}>Odjavi se</Text>
          </Pressable>
        </View>
      )}

      {/* Overlay za zatvaranje klikom na desni deo */}
      {/* Overlay samo na telefonu */}
      {sidebarOpen && Platform.OS !== "web" && (
        <Pressable
          style={styles.overlay}
          onPress={() => setSidebarOpen(false)}
        />
      )}

      {/* Dugme za otvaranje sidebara */}
      {!sidebarOpen && (
        <Pressable
          style={[styles.openBtn, { top: insets.top + 10 }]}
          onPress={() => setSidebarOpen(true)}
        >
          <Text style={styles.openText}>☰</Text>
        </Pressable>
      )}

      {/* Desni deo */}
      <View style={[styles.content, !sidebarOpen && { paddingLeft: 70 }]}>
        <Text style={styles.contentTitle}>Dobrodošao u VoxHub</Text>
        <Text>Ovde će ići search i sadržaj.</Text>
      </View>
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
});
