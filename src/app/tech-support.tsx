import { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Ticket = {
  id: string;
  title: string;
  description: string;
  status: "Otvoren" | "Rešen";
  createdAt: string;
};

export default function TechSupport() {
  const [tickets, setTickets] = useState<Ticket[]>([
    // privremeni podaci za test
    {
      id: "1",
      title: "Ne mogu da rezervišem",
      description: "Kad kliknem na rezerviši, ništa se ne dešava.",
      status: "Otvoren",
      createdAt: "2026-04-05",
    },
  ]);

  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const handleSubmit = () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert("Greška", "Popuni naslov i opis problema.");
      return;
    }

    const newTicket: Ticket = {
      id: Date.now().toString(),
      title: title.trim(),
      description: description.trim(),
      status: "Otvoren",
      createdAt: new Date().toISOString().split("T")[0],
    };

    setTickets([newTicket, ...tickets]);
    setTitle("");
    setDescription("");
    setModalVisible(false);
    Alert.alert("Uspešno", "Problem je prijavljen.");
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Tech Support</Text>

      <Pressable style={styles.reportBtn} onPress={() => setModalVisible(true)}>
        <Text style={styles.reportBtnText}>Prijavi problem</Text>
      </Pressable>

      <ScrollView style={styles.list}>
        {tickets.length === 0 ? (
          <Text style={styles.empty}>Nemaš prijavljenih problema.</Text>
        ) : (
          tickets.map((ticket) => (
            <Pressable
              key={ticket.id}
              style={styles.ticketCard}
              onPress={() => setSelectedTicket(ticket)}
            >
              <View style={styles.ticketHeader}>
                <Text style={styles.ticketTitle}>{ticket.title}</Text>
                <Text
                  style={[
                    styles.status,
                    ticket.status === "Otvoren" ? styles.open : styles.resolved,
                  ]}
                >
                  {ticket.status}
                </Text>
              </View>
              <Text style={styles.date}>{ticket.createdAt}</Text>
            </Pressable>
          ))
        )}
      </ScrollView>

      {/* Modal za novi problem */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Prijavi problem</Text>

            <TextInput
              style={styles.input}
              placeholder="Naslov problema"
              value={title}
              onChangeText={setTitle}
            />

            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Opisi problem što detaljnije..."
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={5}
            />

            <View style={styles.modalButtons}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelText}>Otkaži</Text>
              </Pressable>
              <Pressable style={styles.submitBtn} onPress={handleSubmit}>
                <Text style={styles.submitText}>Pošalji</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal za pregled tiketa */}
      <Modal visible={!!selectedTicket} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{selectedTicket?.title}</Text>
            <Text style={styles.ticketDesc}>{selectedTicket?.description}</Text>
            <Text style={styles.date}>Status: {selectedTicket?.status}</Text>

            <Pressable
              style={styles.closeBtn}
              onPress={() => setSelectedTicket(null)}
            >
              <Text style={styles.closeText}>Zatvori</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 16,
  },
  header: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 16,
  },
  reportBtn: {
    backgroundColor: "#007AFF",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 20,
  },
  reportBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
  list: {
    flex: 1,
  },
  empty: {
    textAlign: "center",
    color: "#888",
    marginTop: 40,
  },
  ticketCard: {
    backgroundColor: "#f8f8f8",
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#eee",
  },
  ticketHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  ticketTitle: {
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  status: {
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  open: {
    backgroundColor: "#ffebee",
    color: "#d32f2f",
  },
  resolved: {
    backgroundColor: "#e8f5e9",
    color: "#2e7d32",
  },
  date: {
    fontSize: 12,
    color: "#888",
    marginTop: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  textArea: {
    height: 120,
    textAlignVertical: "top",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  cancelBtn: {
    padding: 12,
  },
  cancelText: {
    color: "#888",
    fontWeight: "600",
  },
  submitBtn: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  submitText: {
    color: "#fff",
    fontWeight: "600",
  },
  ticketDesc: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  closeBtn: {
    backgroundColor: "#f0f0f0",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  closeText: {
    fontWeight: "600",
  },
});
