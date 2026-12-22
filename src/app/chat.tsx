import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { io } from "socket.io-client";

const API = "https://voxhub.onrender.com";
const socket = io(API);

type ChatRoom = {
  id: string;
  name: string | null;
  type: string;
  city: string | null;
  last_message: string | null;
  unread_count: number;
  display_name: string;
  status?: string;
};

type Message = {
  id: string;
  text: string;
  sender_name: string;
  created_at: string;
  sender_id: string;
};

export default function Chat() {
  const { userId } = useLocalSearchParams();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [chatToDelete, setChatToDelete] = useState<ChatRoom | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"private" | "group">("group");
  const [showNewPrivate, setShowNewPrivate] = useState(false);
  const [showJoinGroup, setShowJoinGroup] = useState(false);
  const [showNewPrivateGroup, setShowNewPrivateGroup] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [groupSearch, setGroupSearch] = useState("");
  const [hoveredMessage, setHoveredMessage] = useState<string | null>(null);
  const [groupChats, setGroupChats] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [chatToLeave, setChatToLeave] = useState<ChatRoom | null>(null);
  const [searchUser, setSearchUser] = useState("");
  const acceptChat = async (chatId: string) => {
    try {
      await fetch(`${API}/chats/${chatId}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });

      // Ažuriraj listu
      setRooms((prev) =>
        prev.map((r) => (r.id === chatId ? { ...r, status: "accepted" } : r))
      );

      // Ažuriraj i trenutno otvoreni chat
      if (selectedRoom?.id === chatId) {
        setSelectedRoom((prev) =>
          prev ? { ...prev, status: "accepted" } : null
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const declineChat = async (chatId: string) => {
    try {
      await fetch(`${API}/chats/${chatId}/decline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
    } catch (err) {
      console.error(err);
    }
  };

  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageMenu, setMessageMenu] = useState<string | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [newMessage, setNewMessage] = useState("");

  // Učitaj chatove
  useEffect(() => {
    if (!userId) return;

    const loadChats = async () => {
      try {
        const res = await fetch(`${API}/my-chats?userId=${userId}`);
        const data = await res.json();
        setRooms(data);

        // Pridruži se svim chatovima da bi lista primala poruke
        data.forEach((room: any) => {
          socket.emit("join-chat", room.id);
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadChats();
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    const handleNewMessage = (message: any) => {
      setRooms((prev) =>
        prev.map((room) => {
          if (room.id === message.chat_id) {
            const isOpen = selectedRoom?.id === room.id;
            const isMine = String(message.sender_id) === String(userId);
            return {
              ...room,
              last_message: message.text,
              last_message_at: message.created_at,
              unread_count: isOpen || isMine ? 0 : (room.unread_count || 0) + 1,
            };
          }
          return room;
        })
      );
    };

    socket.on("new-message", handleNewMessage);

    return () => {
      socket.off("new-message", handleNewMessage);
    };
  }, [userId, selectedRoom]);

  // Učitaj poruke + Socket.io kad se otvori chat
  useEffect(() => {
    if (!selectedRoom) return;

    if (userId) {
      fetch(`${API}/chats/${selectedRoom.id}/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      }).catch(console.error);
    }

    const loadMessages = async () => {
      try {
        const res = await fetch(`${API}/chats/${selectedRoom.id}/messages`);
        const data = await res.json();
        setMessages(data);
      } catch (err) {
        console.error(err);
      }
    };

    loadMessages();

    // Pridruži se sobi
    socket.emit("join-chat", selectedRoom.id);

    // Slušaj nove poruke
    const handleNewMessage = (message: Message) => {
      setMessages((prev) => [...prev, message]);
    };

    const handleMessageUpdated = (updated: any) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === updated.id ? { ...m, text: updated.text } : m
        )
      );
    };

    const handleMessageDeleted = (data: any) => {
      setMessages((prev) => prev.filter((m) => m.id !== data.id));
    };

    socket.on("new-message", handleNewMessage);
    socket.on("message-updated", handleMessageUpdated);
    socket.on("message-deleted", handleMessageDeleted);

    return () => {
      socket.off("new-message", handleNewMessage);
      socket.off("message-updated", handleMessageUpdated);
      socket.off("message-deleted", handleMessageDeleted);
    };
  }, [selectedRoom]);

  useEffect(() => {
    if (!userId) return;

    socket.emit("join-user", userId);

    const onChatCreated = (chat: any) => {
      setRooms((prev) => {
        const exists = prev.find((r) => r.id === chat.id);
        if (exists) return prev;
        return [chat, ...prev];
      });
    };

    const onChatDeleted = (data: { id: string }) => {
      setRooms((prev) => prev.filter((r) => r.id !== data.id));
      if (selectedRoom?.id === data.id) setSelectedRoom(null);
    };

    const onChatUpdated = (data: any) => {
      setRooms((prev) =>
        prev.map((r) => (r.id === data.id ? { ...r, ...data } : r))
      );
      if (selectedRoom?.id === data.id) {
        setSelectedRoom((prev) => (prev ? { ...prev, ...data } : null));
      }
    };

    socket.on("chat-created", onChatCreated);
    socket.on("chat-deleted", onChatDeleted);
    socket.on("chat-updated", onChatUpdated);

    return () => {
      socket.off("chat-created", onChatCreated);
      socket.off("chat-deleted", onChatDeleted);
      socket.off("chat-updated", onChatUpdated);
    };
  }, [userId, selectedRoom]);

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedRoom || !userId) return;

    if (selectedRoom.status === "pending") {
      await acceptChat(selectedRoom.id);
    }

    try {
      if (editingMessage) {
        // Izmena postojeće poruke
        const res = await fetch(`${API}/messages/${editingMessage.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: newMessage, userId }),
        });
        const updated = await res.json();
        setMessages((prev) =>
          prev.map((m) =>
            m.id === editingMessage.id ? { ...m, text: updated.text } : m
          )
        );
        setEditingMessage(null);
      } else {
        // Nova poruka
        await fetch(`${API}/chats/${selectedRoom.id}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            senderId: userId,
            text: newMessage,
          }),
        });
      }
      setNewMessage("");
    } catch (err) {
      console.error(err);
    }
  };

  const filteredRooms = rooms.filter((room) =>
    activeTab === "private" ? room.type === "private" : room.type === "group"
  );

  if (selectedRoom) {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.chatHeader}>
          <Pressable
            onPress={() => setSelectedRoom(null)}
            style={styles.backBtn}
          >
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.chatTitle}>
            {selectedRoom.display_name || selectedRoom.name}
          </Text>
        </View>

        <ScrollView
          style={styles.messages}
          contentContainerStyle={{ padding: 16 }}
        >
          {messageMenu && (
            <Pressable
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 5,
              }}
              onPress={() => setMessageMenu(null)}
            />
          )}
          {messages.map((msg) => (
            <View
              key={msg.id}
              style={[
                styles.messageBubble,
                msg.sender_id === userId
                  ? styles.myMessage
                  : styles.otherMessage,
                { position: "relative" },
              ]}
            >
              {msg.sender_id !== userId && (
                <Text style={styles.sender}>{msg.sender_name}</Text>
              )}
              <Text
                style={
                  msg.sender_id === userId ? styles.myText : styles.otherText
                }
              >
                {msg.text}
              </Text>

              {String(msg.sender_id) === String(userId) && (
                <>
                  <Pressable
                    onPress={() =>
                      setMessageMenu(messageMenu === msg.id ? null : msg.id)
                    }
                    onHoverIn={() => setHoveredMessage(msg.id)}
                    onHoverOut={() => setHoveredMessage(null)}
                    style={{
                      position: "absolute",
                      right: 4,
                      top: 2,
                      padding: 4,
                      opacity:
                        hoveredMessage === msg.id || messageMenu === msg.id
                          ? 1
                          : 0,
                    }}
                  >
                    <Text style={{ color: "#fff", fontSize: 14 }}>▼</Text>
                  </Pressable>

                  {messageMenu === msg.id && (
                    <View
                      style={{
                        position: "absolute",
                        right: 0,
                        top: 28,
                        backgroundColor: "#333",
                        borderRadius: 8,
                        padding: 4,
                        zIndex: 100,
                        minWidth: 120,
                      }}
                    >
                      <Pressable
                        style={{ padding: 10 }}
                        onPress={() => {
                          navigator.clipboard.writeText(msg.text);
                          setMessageMenu(null);
                        }}
                      >
                        <Text style={{ color: "#fff" }}>Kopiraj</Text>
                      </Pressable>
                      <Pressable
                        style={{ padding: 10 }}
                        onPress={() => {
                          setEditingMessage(msg);
                          setNewMessage(msg.text);
                          setMessageMenu(null);
                        }}
                      >
                        <Text style={{ color: "#fff" }}>Izmeni</Text>
                      </Pressable>
                      <Pressable
                        style={{ padding: 10 }}
                        onPress={async () => {
                          try {
                            await fetch(`${API}/messages/${msg.id}`, {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ userId }),
                            });
                            setMessages((prev) =>
                              prev.filter((m) => m.id !== msg.id)
                            );
                            setMessageMenu(null);
                          } catch (err) {
                            console.error(err);
                          }
                        }}
                      >
                        <Text style={{ color: "#fff" }}>Obriši</Text>
                      </Pressable>
                    </View>
                  )}
                </>
              )}
            </View>
          ))}
        </ScrollView>
        {selectedRoom?.status === "pending" && (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              padding: 10,
              backgroundColor: "#fff3e0",
            }}
          >
            <Pressable
              onPress={() => acceptChat(selectedRoom.id)}
              style={{
                backgroundColor: "#4caf50",
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 8,
                marginRight: 10,
              }}
            >
              <Text style={{ color: "#fff" }}>✓ Prihvati</Text>
            </Pressable>
            <Pressable
              onPress={() => declineChat(selectedRoom.id)}
              style={{
                backgroundColor: "#e91e63",
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: "#fff" }}>✕ Odbij</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={newMessage}
            onChangeText={setNewMessage}
            placeholder="Napiši poruku..."
            multiline
            onKeyPress={(e: any) => {
              if (e.nativeEvent.key === "Enter" && !e.nativeEvent.shiftKey) {
                e.preventDefault?.();
                sendMessage();
              }
            }}
          />
          <Pressable style={styles.sendBtn} onPress={sendMessage}>
            <Text style={styles.sendText}>Pošalji</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Chatovi</Text>

      {/* Taba */}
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

      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView>
          {filteredRooms.length === 0 ? (
            <Text style={{ textAlign: "center", marginTop: 40, color: "#888" }}>
              Nema chatova
            </Text>
          ) : (
            filteredRooms.map((room) => {
              const unread = room.unread_count || 0;
              const subText = room.last_message || "Nema poruka";

              return (
                <View key={room.id} style={styles.roomCard}>
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() => {
                      setSelectedRoom(room);
                      setRooms((prev) =>
                        prev.map((r) =>
                          r.id === room.id ? { ...r, unread_count: 0 } : r
                        )
                      );
                    }}
                  >
                    <Text style={styles.roomName}>
                      {room.display_name || room.name}
                    </Text>
                    <Text style={styles.lastMessage} numberOfLines={1}>
                      {subText}
                    </Text>
                  </Pressable>

                  {unread > 0 && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>
                        {unread > 2 ? "2+ poruke" : unread}
                      </Text>
                    </View>
                  )}

                  {/* Dugmad za prihvatanje/odbijanje */}
                  {room.type === "private" && room.status === "pending" && (
                    <View style={{ flexDirection: "row" }}>
                      <Pressable
                        onPress={() => acceptChat(room.id)}
                        style={{ padding: 8 }}
                      >
                        <Text style={{ fontSize: 18, color: "#4caf50" }}>
                          ✓
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => declineChat(room.id)}
                        style={{ padding: 8 }}
                      >
                        <Text style={{ fontSize: 18, color: "#e91e63" }}>
                          ✕
                        </Text>
                      </Pressable>
                    </View>
                  )}

                  {/* Kanta (samo ako nije pending ili ako hoćeš da je uvek vidi) */}
                  {room.type === "private" &&
                    room.status !== "pending" &&
                    !room.display_name?.includes(",") && (
                      <Pressable
                        onPress={() => setChatToDelete(room)}
                        style={{ padding: 8, marginLeft: 8 }}
                      >
                        <Text style={{ fontSize: 18, color: "#e91e63" }}>
                          🗑️
                        </Text>
                      </Pressable>
                    )}

                  {(room.type === "group" ||
                    (room.type === "private" &&
                      room.status !== "pending" &&
                      room.display_name?.includes(","))) && (
                    <Pressable
                      onPress={() => setChatToLeave(room)}
                      style={{ padding: 8, marginLeft: 8 }}
                    >
                      <Text style={{ fontSize: 16, color: "#e91e63" }}>
                        Izađi
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })
          )}

          {activeTab === "private" ? (
            <View style={{ flexDirection: "row", margin: 16, gap: 10 }}>
              <Pressable
                style={[styles.joinBtn, { flex: 1, margin: 0 }]}
                onPress={() => {
                  setShowNewPrivate(true);
                  fetch(`${API}/users`)
                    .then((r) => r.json())
                    .then(setUsers)
                    .catch(console.error);
                }}
              >
                <Text style={styles.joinText}>+ Privatni chat</Text>
              </Pressable>
              <Pressable
                style={[styles.joinBtn, { flex: 1, margin: 0 }]}
                onPress={() => {
                  setShowNewPrivateGroup(true);
                  fetch(`${API}/users`)
                    .then((r) => r.json())
                    .then(setUsers)
                    .catch(console.error);
                }}
              >
                <Text style={styles.joinText}>+ Privatni grupni</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={styles.joinBtn}
              onPress={() => {
                setShowJoinGroup(true);
                fetch(`${API}/group-chats`)
                  .then((r) => r.json())
                  .then(setGroupChats)
                  .catch(console.error);
              }}
            >
              <Text style={styles.joinText}>+ Pridruži se drugom chatu</Text>
            </Pressable>
          )}
        </ScrollView>
      )}

      {chatToDelete && (
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Obriši chat?</Text>
            <Text style={styles.modalText}>
              Da li si siguran da želiš da obrišeš chat sa{" "}
              {chatToDelete.display_name}? Ovo će obrisati chat za oba člana.
            </Text>
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: "#ccc" }]}
                onPress={() => setChatToDelete(null)}
              >
                <Text>Otkaži</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: "#e91e63" }]}
                onPress={async () => {
                  try {
                    await fetch(`${API}/chats/${chatToDelete.id}`, {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ userId }),
                    });
                    setRooms((prev) =>
                      prev.filter((r) => r.id !== chatToDelete.id)
                    );
                    setChatToDelete(null);
                  } catch (err) {
                    console.error(err);
                    alert("Greška pri brisanju");
                  }
                }}
              >
                <Text style={{ color: "#fff" }}>Siguran</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {chatToLeave && (
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Izađi iz chata?</Text>
            <Text style={styles.modalText}>
              Da li si siguran da želiš da izađeš iz{" "}
              {chatToLeave.display_name || chatToLeave.name}?
            </Text>
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: "#ccc" }]}
                onPress={() => setChatToLeave(null)}
              >
                <Text>Otkaži</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: "#e91e63" }]}
                onPress={async () => {
                  try {
                    await fetch(`${API}/chats/${chatToLeave.id}/leave`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ userId }),
                    });
                    setRooms((prev) =>
                      prev.filter((r) => r.id !== chatToLeave.id)
                    );
                    setChatToLeave(null);
                  } catch (err) {
                    console.error(err);
                  }
                }}
              >
                <Text style={{ color: "#fff" }}>Izađi</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {showNewPrivate && (
        <View style={styles.modalOverlay}>
          <View style={[styles.modal, { maxHeight: "70%" }]}>
            <Text style={styles.modalTitle}>Novi privatni chat</Text>

            <TextInput
              style={styles.input}
              placeholder="Pretraži korisnika..."
              value={searchUser}
              onChangeText={setSearchUser}
            />

            <ScrollView style={{ maxHeight: 300, marginVertical: 10 }}>
              {users
                .filter(
                  (u) =>
                    u.id !== userId &&
                    u.name?.toLowerCase().includes(searchUser.toLowerCase())
                )
                .map((user) => (
                  <Pressable
                    key={user.id}
                    style={{
                      padding: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: "#eee",
                    }}
                    onPress={async () => {
                      try {
                        const res = await fetch(`${API}/chats`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            type: "private",
                            members: [userId, user.id],
                            createdBy: userId,
                          }),
                        });

                        console.log("Status:", res.status);
                        const newChat = await res.json();
                        console.log("Odgovor:", newChat);

                        if (!res.ok) {
                          alert("Greška: " + (newChat.error || "Nepoznata"));
                          return;
                        }

                        setShowNewPrivate(false);
                        setSearchUser("");
                      } catch (err) {
                        console.error(err);
                        alert("Greška pri kreiranju chata");
                      }
                    }}
                  >
                    <Text>{user.name}</Text>
                  </Pressable>
                ))}
            </ScrollView>

            <Pressable
              style={[
                styles.modalBtn,
                { backgroundColor: "#ccc", alignSelf: "center" },
              ]}
              onPress={() => {
                setShowNewPrivate(false);
                setSearchUser("");
              }}
            >
              <Text>Zatvori</Text>
            </Pressable>
          </View>
        </View>
      )}

      {showNewPrivateGroup && (
        <View style={styles.modalOverlay}>
          <View style={[styles.modal, { maxHeight: "70%" }]}>
            <Text style={styles.modalTitle}>Novi privatni grupni chat</Text>

            <TextInput
              style={styles.input}
              placeholder="Pretraži korisnike..."
              value={searchUser}
              onChangeText={setSearchUser}
            />

            <ScrollView style={{ maxHeight: 300, marginVertical: 10 }}>
              {users
                .filter(
                  (u) =>
                    u.id !== userId &&
                    u.name?.toLowerCase().includes(searchUser.toLowerCase())
                )
                .map((user) => {
                  const isSelected = selectedUsers.includes(user.id);
                  return (
                    <Pressable
                      key={user.id}
                      style={{
                        padding: 12,
                        borderBottomWidth: 1,
                        borderBottomColor: "#eee",
                        backgroundColor: isSelected ? "#e3f2fd" : "transparent",
                      }}
                      onPress={() => {
                        setSelectedUsers((prev) =>
                          isSelected
                            ? prev.filter((id) => id !== user.id)
                            : [...prev, user.id]
                        );
                      }}
                    >
                      <Text>
                        {user.name} {isSelected ? "✓" : ""}
                      </Text>
                    </Pressable>
                  );
                })}
            </ScrollView>

            <View
              style={{
                flexDirection: "row",
                gap: 10,
                justifyContent: "center",
              }}
            >
              <Pressable
                style={[styles.modalBtn, { backgroundColor: "#ccc" }]}
                onPress={() => {
                  setShowNewPrivateGroup(false);
                  setSearchUser("");
                  setSelectedUsers([]);
                }}
              >
                <Text>Zatvori</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: "#007bff" }]}
                onPress={async () => {
                  if (selectedUsers.length === 0) return;
                  try {
                    const res = await fetch(`${API}/chats`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        type: "private",
                        members: [userId, ...selectedUsers],
                        createdBy: userId,
                        isGroup: true,
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      alert(data.error || "Greška");
                      return;
                    }
                    setShowNewPrivateGroup(false);
                    setSearchUser("");
                    setSelectedUsers([]);
                  } catch (err) {
                    console.error(err);
                  }
                }}
              >
                <Text style={{ color: "#fff" }}>Kreiraj</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {showJoinGroup && (
        <View style={styles.modalOverlay}>
          <View style={[styles.modal, { maxHeight: "70%" }]}>
            <Text style={styles.modalTitle}>Pridruži se grupnom chatu</Text>

            <TextInput
              style={styles.input}
              placeholder="Pretraži po gradu ili imenu..."
              value={groupSearch}
              onChangeText={setGroupSearch}
            />

            <ScrollView style={{ maxHeight: 300, marginVertical: 10 }}>
              {groupChats
                .filter(
                  (c) =>
                    c.name?.toLowerCase().includes(groupSearch.toLowerCase()) ||
                    c.city?.toLowerCase().includes(groupSearch.toLowerCase())
                )
                .map((chat) => (
                  <Pressable
                    key={chat.id}
                    style={{
                      padding: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: "#eee",
                    }}
                    onPress={async () => {
                      try {
                        await fetch(`${API}/chats/${chat.id}/join`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ userId }),
                        });
                        setShowJoinGroup(false);
                        setGroupSearch("");
                        const res = await fetch(
                          `${API}/my-chats?userId=${userId}`
                        );
                        setRooms(await res.json());
                      } catch (err) {
                        console.error(err);
                      }
                    }}
                  >
                    <Text style={{ fontWeight: "600" }}>{chat.name}</Text>
                    <Text style={{ color: "#666", fontSize: 13 }}>
                      {chat.city}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>

            <Pressable
              style={[
                styles.modalBtn,
                { backgroundColor: "#ccc", alignSelf: "center" },
              ]}
              onPress={() => {
                setShowJoinGroup(false);
                setGroupSearch("");
              }}
            >
              <Text>Zatvori</Text>
            </Pressable>
          </View>
        </View>
      )}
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
  unreadDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#e91e63",
    marginLeft: 10,
  },
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  modal: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 12,
    width: "80%",
    maxWidth: 320,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 10,
  },
  modalText: {
    fontSize: 14,
    color: "#555",
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  modalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
});
