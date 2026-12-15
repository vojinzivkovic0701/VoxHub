import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Ticket = {
  id: string;
  title: string;
  description: string;
  status: "Otvoren" | "Rešen";
  createdAt: string;
  userEmail: string;
  userName: string;
};

export default function TechSupportAdmin() {
  const [tickets, setTickets] = useState<Ticket[]>([
    {
      id: "1",
      title: "Ne mogu da rezervišem",
      description: "Kad kliknem na rezerviši, ništa se ne dešava.",
      status: "Otvoren",
      createdAt: "2026-04-05",
      userEmail: "korisnik1@gmail.com",
      userName: "Marko",
    },
    {
      id: "2",
      title: "Mapa se ne učitava",
      description: "Kad otvorim mapu, ostaje prazno.",
      status: "Otvoren",
      createdAt: "2026-04-06",
      userEmail: "ana@gmail.com",
      userName: "Ana",
    },
  ]);

  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const closeTicket = (id: string) => {
    setTickets((prev) => prev.filter((t) => t.id !== id));
    setSelectedTicket(null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Tech Support (Admin)</Text>
      <Text style={styles.sub}>Svi prijavljeni problemi</Text>

      <ScrollView>
        {tickets.length === 0 ? (
          <Text style={styles.empty}>Nema otvorenih problema.</Text>
        ) : (
          tickets.map((ticket) => (
            <Pressable
              key={ticket.id}
              style={styles.ticketCard}
              onPress={() => setSelectedTicket(ticket)}
            >
              <View style={styles.ticketHeader}>
                <Text style={styles.ticketTitle}>{ticket.title}</Text>
                <Text style={styles.status}>{ticket.status}</Text>
              </View>
              <Text style={styles.user}>
                {ticket.userName} • {ticket.userEmail}
              </Text>
              <Text style={styles.date}>{ticket.createdAt}</Text>
            </Pressable>
          ))
        )}
      </ScrollView>

      {/* Modal */}
      <Modal
        visible={selectedTicket !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedTicket(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{selectedTicket?.title}</Text>
            <Text style={styles.userInfo}>
              Korisnik: {selectedTicket?.userName} ({selectedTicket?.userEmail})
            </Text>
            <Text style={styles.ticketDesc}>{selectedTicket?.description}</Text>
            <Text style={styles.date}>Datum: {selectedTicket?.createdAt}</Text>

            <View style={styles.modalButtons}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setSelectedTicket(null)}
              >
                <Text style={styles.cancelText}>Nazad</Text>
              </Pressable>

              <Pressable
                style={styles.closeBtn}
                onPress={() => {
                  if (selectedTicket) {
                    closeTicket(selectedTicket.id);
                  }
                }}
              >
                <Text style={styles.closeText}>Zatvori problem</Text>
              </Pressable>
            </View>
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
  },
  sub: {
    fontSize: 14,
    color: "#666",
    marginBottom: 16,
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
    backgroundColor: "#ffebee",
    color: "#d32f2f",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  user: {
    fontSize: 13,
    color: "#555",
    marginTop: 4,
  },
  date: {
    fontSize: 12,
    color: "#888",
    marginTop: 4,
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
    marginBottom: 8,
  },
  userInfo: {
    fontSize: 14,
    color: "#555",
    marginBottom: 12,
  },
  ticketDesc: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 16,
  },
  cancelBtn: {
    padding: 12,
    marginRight: 10,
  },
  cancelText: {
    color: "#888",
    fontWeight: "600",
  },
  closeBtn: {
    backgroundColor: "#d32f2f",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  closeText: {
    color: "#fff",
    fontWeight: "600",
  },
});
