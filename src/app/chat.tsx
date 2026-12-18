import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type ChatRoom = {
  id: string;
  name: string;
  lastMessage: string;
  unread: number;
};

type Message = {
  id: string;
  text: string;
  sender: string;
  time: string;
  isMine: boolean;
};

export default function Chat() {
  const [rooms, setRooms] = useState<ChatRoom[]>([
    {
      id: "1",
      name: "Zlatibor - Vlasnici",
      lastMessage: "Da li je neko slobodan ovog vikenda?",
      unread: 2,
    },
    {
      id: "2",
      name: "Kopaonik - Vlasnici",
      lastMessage: "Pozdrav svima!",
      unread: 0,
    },
    {
      id: "3",
      name: "Opšti chat",
      lastMessage: "Ko ide na seminar?",
      unread: 1,
    },
  ]);

  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null);
  const [activeTab, setActiveTab] = useState<"private" | "group">("group");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "m1",
      text: "Pozdrav svima!",
      sender: "Marko",
      time: "10:30",
      isMine: false,
    },
    {
      id: "m2",
      text: "Zdravo! Da li je neko slobodan?",
      sender: "Ja",
      time: "10:32",
      isMine: true,
    },
  ]);
  const [newMessage, setNewMessage] = useState("");

  const sendMessage = () => {
    if (!newMessage.trim()) return;

    const msg: Message = {
      id: Date.now().toString(),
      text: newMessage,
      sender: "Ja",
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      isMine: true,
    };

    setMessages((prev) => [...prev, msg]);
    setNewMessage("");
  };

  if (selectedRoom) {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View style={styles.chatHeader}>
          <Pressable
            onPress={() => setSelectedRoom(null)}
            style={styles.backBtn}
          >
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.chatTitle}>{selectedRoom.name}</Text>
        </View>

        {/* Poruke */}
        <ScrollView
          style={styles.messages}
          contentContainerStyle={{ padding: 16 }}
        >
          {messages.map((msg) => (
            <View
              key={msg.id}
              style={[
                styles.messageBubble,
                msg.isMine ? styles.myMessage : styles.otherMessage,
              ]}
            >
              {!msg.isMine && <Text style={styles.sender}>{msg.sender}</Text>}
              <Text style={msg.isMine ? styles.myText : styles.otherText}>
                {msg.text}
              </Text>
              <Text style={styles.time}>{msg.time}</Text>
            </View>
          ))}
        </ScrollView>

        {/* Input */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={newMessage}
            onChangeText={setNewMessage}
            placeholder="Napiši poruku..."
            multiline
          />
          <Pressable style={styles.sendBtn} onPress={sendMessage}>
            <Text style={styles.sendText}>Pošalji</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // Lista chatova
  return (
    <View style={styles.container}>
      <Text style={styles.header}>Chatovi</Text>
      <Text style={styles.sub}>Grupe i privatne poruke</Text>

      {/* Taba Privatni / Grupni */}
      <View style={styles.tabContainer}>
        <Pressable
          style={[styles.tab, activeTab === "private" && styles.activeTab]}
          onPress={() => setActiveTab("private")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "private" && styles.activeTabText,
            ]}
          >
            Privatni
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, activeTab === "group" && styles.activeTab]}
          onPress={() => setActiveTab("group")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "group" && styles.activeTabText,
            ]}
          >
            Grupni
          </Text>
        </Pressable>
      </View>

      <ScrollView>
        {rooms
          .filter((room) =>
            activeTab === "private"
              ? room.name.includes("Privatni") // privremeno, kasnije ćemo po type
              : !room.name.includes("Privatni")
          )
          .map((room) => (
            <Pressable
              key={room.id}
              style={styles.roomCard}
              onPress={() => setSelectedRoom(room)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.roomName}>{room.name}</Text>
                <Text style={styles.lastMessage} numberOfLines={1}>
                  {room.lastMessage}
                </Text>
              </View>
              {room.unread > 0 && (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadText}>{room.unread}</Text>
                </View>
              )}
            </Pressable>
          ))}

        <Pressable style={styles.joinBtn}>
          <Text style={styles.joinText}>
            {activeTab === "private"
              ? "+ Novi privatni chat"
              : "+ Pridruži se drugom chatu"}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    fontSize: 24,
    fontWeight: "bold",
    padding: 16,
  },
  sub: {
    fontSize: 14,
    color: "#666",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  roomCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  roomName: {
    fontSize: 16,
    fontWeight: "600",
  },
  lastMessage: {
    fontSize: 13,
    color: "#888",
    marginTop: 4,
  },
  unreadBadge: {
    backgroundColor: "#e91e63",
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },
  unreadText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
  joinBtn: {
    margin: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    alignItems: "center",
  },
  joinText: {
    color: "#555",
    fontWeight: "600",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  backBtn: {
    marginRight: 12,
  },
  backText: {
    fontSize: 24,
  },
  chatTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  messages: { flex: 1 },
  messageBubble: {
    maxWidth: "80%",
    marginBottom: 12,
    padding: 12,
    borderRadius: 16,
  },
  myMessage: {
    alignSelf: "flex-end",
    backgroundColor: "#1976d2",
  },
  otherMessage: {
    alignSelf: "flex-start",
    backgroundColor: "#f0f0f0",
  },
  sender: {
    fontSize: 12,
    fontWeight: "600",
    color: "#555",
    marginBottom: 4,
  },
  myText: {
    color: "#fff",
    fontSize: 15,
  },
  otherText: {
    color: "#000",
    fontSize: 15,
  },
  time: {
    fontSize: 11,
    color: "#aaa",
    marginTop: 4,
    textAlign: "right",
  },
  inputContainer: {
    flexDirection: "row",
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: "#eee",
    alignItems: "flex-end",
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 100,
    marginRight: 10,
  },
  sendBtn: {
    backgroundColor: "#1976d2",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  sendText: {
    color: "#fff",
    fontWeight: "600",
  },
  tabContainer: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: "#f0f0f0",
    borderRadius: 10,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: "#007bff",
  },
  tabText: {
    fontWeight: "600",
    color: "#555",
  },
  activeTabText: {
    color: "#fff",
  },
});
