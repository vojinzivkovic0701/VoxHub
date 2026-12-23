import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface Ticket {
  id: string;
  title: string;
  description: string;
  apartment: string;
  location: string;
  createdBy: string;
  createdAt: string;
  media: string[];
  status: "otvoren" | "u toku" | "zatvoren";
  user_id?: string | number;
  created_by_name?: string;
  created_at?: string;
}

interface Props {
  role: string;
  userName: string;
  userId?: string | number;
}

export default function Tickets({ role, userName, userId }: Props) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [newMedia, setNewMedia] = useState<string[]>([]);
  const [ticketToDelete, setTicketToDelete] = useState<Ticket | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newApartment, setNewApartment] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [filter, setFilter] = useState<"moji" | "tudji">("moji");
  const [fullImageIndex, setFullImageIndex] = useState<number | null>(null);

  const API = "https://voxhub.onrender.com";

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API}/tickets`);
        const data = await res.json();
        setTickets(data);
      } catch (err) {
        console.error(err);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API}/tickets`);
        const data = await res.json();
        setTickets(data);
      } catch (err) {
        console.error(err);
      }
    };
    load();

    const interval = setInterval(load, 1000);
    return () => clearInterval(interval);
  }, []);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsMultipleSelection: true,
      quality: 0.7,
    });

    if (!result.canceled) {
      const uris = result.assets.map((a) => a.uri);
      setNewMedia([...newMedia, ...uris]);
    }
  };

  const filtered = tickets.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      (t.apartment || "").toLowerCase().includes(search.toLowerCase()) ||
      (t.location || "").toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (role !== "vlasnik") return true;

    if (filter === "moji") return t.user_id === userId;
    return t.user_id !== userId;
  });

  if (selectedTicket) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: "#f8f9fa" }}
        edges={["top"]}
      >
        <ScrollView style={{ flex: 1, padding: 20 }}>
          <Pressable
            onPress={() => setSelectedTicket(null)}
            style={{ marginBottom: 16, marginLeft: 50, marginTop: 8 }}
          >
            <Text style={{ color: "#007AFF", fontSize: 16 }}>← Nazad</Text>
          </Pressable>

          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>{selectedTicket.title}</Text>

            <Text style={styles.detailLabel}>Status</Text>
            <Text style={[styles.detailValue, { color: "#007AFF" }]}>
              {selectedTicket.status}
            </Text>

            <Text style={styles.detailLabel}>Opis</Text>
            <Text style={styles.detailValue}>{selectedTicket.description}</Text>

            <Text style={styles.detailLabel}>Apartman</Text>
            <Text style={styles.detailValue}>
              {selectedTicket.apartment || "-"}
            </Text>

            <Text style={styles.detailLabel}>Lokacija</Text>
            <Text style={styles.detailValue}>
              {selectedTicket.location || "-"}
            </Text>

            <Text style={styles.detailLabel}>Napravio</Text>
            <Text style={styles.detailValue}>
              {(selectedTicket as any).created_by_name ||
                selectedTicket.createdBy ||
                "-"}
            </Text>

            <Text style={styles.detailLabel}>Datum</Text>
            <Text style={styles.detailValue}>
              {(selectedTicket as any).created_at?.split("T")[0] ||
                selectedTicket.createdAt ||
                "-"}
            </Text>

            {selectedTicket.media && selectedTicket.media.length > 0 && (
              <>
                <Text style={styles.detailLabel}>Slike / Video</Text>
                <ScrollView horizontal style={{ marginTop: 8 }}>
                  {selectedTicket.media.map((uri, i) => (
                    <Pressable
                      key={i}
                      onPress={() => setFullImageIndex(i)}
                      style={{ marginRight: 10 }}
                    >
                      <Image
                        source={{ uri }}
                        style={{
                          width: 120,
                          height: 120,
                          borderRadius: 10,
                        }}
                      />
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}

            {role === "radnik" && (
              <Pressable
                onPress={async () => {
                  if (!userId || !selectedTicket.user_id) return;
                  try {
                    const res = await fetch(`${API}/chats`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        type: "private",
                        members: [userId, selectedTicket.user_id],
                        createdBy: userId,
                      }),
                    });
                    if (res.ok) {
                      alert("Chat otvoren! Idi na Chatovi.");
                    }
                  } catch (err) {
                    console.error(err);
                  }
                }}
                style={{
                  backgroundColor: "#007AFF",
                  padding: 14,
                  borderRadius: 12,
                  alignItems: "center",
                  marginTop: 16,
                }}
              >
                <Text
                  style={{ color: "white", fontWeight: "600", fontSize: 16 }}
                >
                  Poruke
                </Text>
              </Pressable>
            )}

            {role === "vlasnik" && selectedTicket.user_id === userId && (
              <Pressable
                onPress={() => setTicketToDelete(selectedTicket)}
                style={{
                  backgroundColor: "#ff3b30",
                  padding: 14,
                  borderRadius: 12,
                  alignItems: "center",
                  marginTop: 24,
                }}
              >
                <Text
                  style={{
                    color: "white",
                    fontWeight: "600",
                    fontSize: 16,
                  }}
                >
                  Obriši tiket
                </Text>
              </Pressable>
            )}
          </View>
        </ScrollView>

        {fullImageIndex !== null && selectedTicket?.media && (
          <Modal
            visible={true}
            transparent={false}
            animationType="fade"
            onRequestClose={() => setFullImageIndex(null)}
          >
            <View
              style={{
                flex: 1,
                backgroundColor: "black",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Pressable
                onPress={() => setFullImageIndex(null)}
                style={{
                  position: "absolute",
                  top: 50,
                  left: 20,
                  zIndex: 10,
                  backgroundColor: "rgba(0,0,0,0.5)",
                  borderRadius: 20,
                  width: 40,
                  height: 40,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ color: "white", fontSize: 22, fontWeight: "bold" }}
                >
                  ✕
                </Text>
              </Pressable>

              <Image
                source={{ uri: selectedTicket.media[fullImageIndex] }}
                style={{ width: "100%", height: "70%" }}
                resizeMode="contain"
              />

              <View
                style={{
                  position: "absolute",
                  bottom: 40,
                  flexDirection: "row",
                  gap: 40,
                }}
              >
                {fullImageIndex > 0 && (
                  <Pressable
                    onPress={() => setFullImageIndex(fullImageIndex - 1)}
                    style={{
                      backgroundColor: "rgba(255,255,255,0.2)",
                      paddingHorizontal: 20,
                      paddingVertical: 12,
                      borderRadius: 30,
                    }}
                  >
                    <Text style={{ color: "white", fontSize: 20 }}>←</Text>
                  </Pressable>
                )}

                {fullImageIndex < selectedTicket.media.length - 1 && (
                  <Pressable
                    onPress={() => setFullImageIndex(fullImageIndex + 1)}
                    style={{
                      backgroundColor: "rgba(255,255,255,0.2)",
                      paddingHorizontal: 20,
                      paddingVertical: 12,
                      borderRadius: 30,
                    }}
                  >
                    <Text style={{ color: "white", fontSize: 20 }}>→</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </Modal>
        )}

        <Modal visible={!!ticketToDelete} transparent animationType="fade">
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.4)",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View
              style={{
                backgroundColor: "white",
                borderRadius: 16,
                padding: 20,
                width: "80%",
                maxWidth: 340,
              }}
            >
              <Text
                style={{ fontSize: 18, fontWeight: "bold", marginBottom: 12 }}
              >
                Obriši tiket
              </Text>
              <Text style={{ marginBottom: 20 }}>
                Da li si siguran da želiš da obrišeš "{ticketToDelete?.title}"?
              </Text>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Pressable
                  onPress={() => setTicketToDelete(null)}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 10,
                    alignItems: "center",
                    backgroundColor: "#eee",
                  }}
                >
                  <Text>Otkaži</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    if (!ticketToDelete) return;
                    await fetch(`${API}/tickets/${ticketToDelete.id}`, {
                      method: "DELETE",
                    });
                    setTickets(
                      tickets.filter((t) => t.id !== ticketToDelete.id)
                    );
                    setTicketToDelete(null);
                    setSelectedTicket(null);
                    const reload = await fetch(`${API}/tickets`);
                    setTickets(await reload.json());
                  }}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 10,
                    alignItems: "center",
                    backgroundColor: "#dc3545",
                  }}
                >
                  <Text style={{ color: "white" }}>Obriši</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#f8f9fa",
        paddingTop: Platform.OS === "web" ? -10 : 33,
      }}
    >
      <View style={{ padding: 16 }}>
        <TextInput
          placeholder="Pretraži tikete..."
          placeholderTextColor="#555"
          value={search}
          onChangeText={setSearch}
          style={styles.search}
        />
        {role === "vlasnik" && (
          <View style={styles.toggleContainer}>
            <Pressable
              onPress={() => setFilter("moji")}
              style={[
                styles.toggleBtn,
                filter === "moji" && styles.toggleActive,
              ]}
            >
              <Text
                style={[
                  styles.toggleText,
                  filter === "moji" && styles.toggleTextActive,
                ]}
              >
                Moji tiketi
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setFilter("tudji")}
              style={[
                styles.toggleBtn,
                filter === "tudji" && styles.toggleActive,
              ]}
            >
              <Text
                style={[
                  styles.toggleText,
                  filter === "tudji" && styles.toggleTextActive,
                ]}
              >
                Tuđi tiketi
              </Text>
            </Pressable>
          </View>
        )}
        {role === "vlasnik" && (
          <Pressable onPress={() => setShowForm(true)} style={styles.addBtn}>
            <Text style={{ color: "white", fontWeight: "600" }}>
              + Novi tiket
            </Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingTop: 0 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Pressable
              style={{ flex: 1 }}
              onPress={() => setSelectedTicket(item)}
            >
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardSub}>{item.apartment}</Text>
              <Text style={styles.cardLoc}>{item.location}</Text>
              <Text style={styles.cardStatus}>{item.status}</Text>
            </Pressable>

            {role === "vlasnik" && item.user_id === userId && (
              <Pressable
                onPress={() => setTicketToDelete(item)}
                style={{
                  position: "absolute",
                  right: 12,
                  top: 12,
                  padding: 8,
                }}
              >
                <Text style={{ fontSize: 18 }}>🗑️</Text>
              </Pressable>
            )}
          </View>
        )}
        ListEmptyComponent={
          <Text style={{ textAlign: "center", color: "#888", marginTop: 40 }}>
            Nema tiketa
          </Text>
        }
      />

      {showForm && (
        <View style={styles.formOverlay}>
          <View style={styles.form}>
            <Text
              style={{ fontSize: 18, fontWeight: "bold", marginBottom: 16 }}
            >
              Novi tiket
            </Text>

            <TextInput
              placeholder="Naslov problema"
              placeholderTextColor="#555"
              value={newTitle}
              onChangeText={setNewTitle}
              style={styles.input}
            />
            <TextInput
              placeholder="Opis"
              placeholderTextColor="#555"
              value={newDescription}
              onChangeText={setNewDescription}
              style={[styles.input, { height: 80, textAlignVertical: "top" }]}
              multiline
            />
            <TextInput
              placeholder="Apartman"
              placeholderTextColor="#555"
              value={newApartment}
              onChangeText={setNewApartment}
              style={styles.input}
            />
            <TextInput
              placeholder="Lokacija"
              placeholderTextColor="#555"
              value={newLocation}
              onChangeText={setNewLocation}
              style={styles.input}
            />

            <Pressable onPress={pickImage} style={styles.mediaBtn}>
              <Text style={{ color: "#007AFF" }}>+ Dodaj slike / video</Text>
            </Pressable>

            {newMedia.length > 0 && (
              <ScrollView horizontal style={{ marginVertical: 8 }}>
                {newMedia.map((uri, i) => (
                  <Image
                    key={i}
                    source={{ uri }}
                    style={{
                      width: 70,
                      height: 70,
                      borderRadius: 8,
                      marginRight: 8,
                    }}
                  />
                ))}
              </ScrollView>
            )}

            <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
              <Pressable
                onPress={() => {
                  setShowForm(false);
                  setNewMedia([]);
                }}
                style={[styles.formBtn, { backgroundColor: "#eee" }]}
              >
                <Text>Otkaži</Text>
              </Pressable>

              <Pressable
                onPress={async () => {
                  if (!newTitle.trim()) return;

                  try {
                    const res = await fetch(`${API}/tickets`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        user_id: userId,
                        title: newTitle,
                        description: newDescription,
                        apartment: newApartment,
                        location: newLocation,
                      }),
                    });

                    if (res.ok) {
                      const data = await res.json();
                      setTickets([data, ...tickets]);
                      setNewTitle("");
                      setNewDescription("");
                      setNewApartment("");
                      setNewLocation("");
                      setNewMedia([]);
                      setShowForm(false);
                      const reload = await fetch(`${API}/tickets`);
                      setTickets(await reload.json());
                    }
                  } catch (err) {
                    console.error(err);
                  }
                }}
                style={[styles.formBtn, { backgroundColor: "#007AFF" }]}
              >
                <Text style={{ color: "white", fontWeight: "600" }}>
                  Sačuvaj
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <Modal visible={!!ticketToDelete} transparent animationType="fade">
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.4)",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <View
            style={{
              backgroundColor: "white",
              borderRadius: 16,
              padding: 20,
              width: "80%",
              maxWidth: 340,
            }}
          >
            <Text
              style={{ fontSize: 18, fontWeight: "bold", marginBottom: 12 }}
            >
              Obriši tiket
            </Text>
            <Text style={{ marginBottom: 20 }}>
              Da li si siguran da želiš da obrišeš "{ticketToDelete?.title}"?
            </Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Pressable
                onPress={() => setTicketToDelete(null)}
                style={{
                  flex: 1,
                  padding: 12,
                  borderRadius: 10,
                  alignItems: "center",
                  backgroundColor: "#eee",
                }}
              >
                <Text>Otkaži</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (!ticketToDelete) return;
                  await fetch(`${API}/tickets/${ticketToDelete.id}`, {
                    method: "DELETE",
                  });
                  setTicketToDelete(null);
                  setSelectedTicket(null);
                  const reload = await fetch(`${API}/tickets`);
                  setTickets(await reload.json());
                }}
                style={{
                  flex: 1,
                  padding: 12,
                  borderRadius: 10,
                  alignItems: "center",
                  backgroundColor: "#dc3545",
                }}
              >
                <Text style={{ color: "white" }}>Obriši</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    backgroundColor: "white",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    marginLeft: 50,
    marginTop: 8,
    color: "#000",
  },
  addBtn: {
    backgroundColor: "#007AFF",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 12,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  cardSub: {
    fontSize: 14,
    color: "#007AFF",
    marginTop: 4,
  },
  cardLoc: {
    fontSize: 13,
    color: "#666",
    marginTop: 2,
  },
  cardStatus: {
    fontSize: 13,
    color: "#888",
    marginTop: 6,
    textTransform: "capitalize",
  },
  detailCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
  },
  detailTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 16,
  },
  detailLabel: {
    fontSize: 13,
    color: "#888",
    marginTop: 12,
  },
  detailValue: {
    fontSize: 16,
    marginTop: 2,
  },
  formOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 20,
  },
  form: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
  },
  input: {
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 12,
    color: "#000",
  },
  formBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  toggleContainer: {
    flexDirection: "row",
    backgroundColor: "#e8e8e8",
    borderRadius: 12,
    padding: 4,
    marginTop: 12,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  toggleActive: {
    backgroundColor: "#007AFF",
  },
  toggleText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#555",
  },
  toggleTextActive: {
    color: "white",
  },
  mediaBtn: {
    backgroundColor: "#f0f0f0",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 8,
  },
});
