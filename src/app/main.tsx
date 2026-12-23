import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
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
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { io } from "socket.io-client";
import Apartments from "./apartments";
import Chat from "./chat";
import Favorites from "./favorites";
import TechSupport from "./tech-support";
import TechSupportAdmin from "./TechSupportAdmin";
import Tickets from "./tickets";
import Workers from "./workers";
const socket = io("https://voxhub.onrender.com", { transports: ["websocket"] });

export default function Main() {
  type Worker = {
    id: string;
    ime: string;
    tip: "Majstor" | "Čistač";
    predeo: string;
    opis: string;
    dostupanOd?: string;
    slika?: string; // dodaj ovo
    ocene?: { userId: string; ocena: number }[];
  };
  const {
    role: roleParam,
    email,
    name,
    userId: userIdParam,
  } = useLocalSearchParams();
  const userEmail = Array.isArray(email) ? email[0] : email;
  const userName = (Array.isArray(name) ? name[0] : name) || "Korisnik";
  const role = (roleParam as string) || "vlasnik";
  const isTurista = role?.toLowerCase() === "turista";
  const openPrivateChatWithOwner = async () => {
    if (!userId || !selectedApartment?.owner_id) {
      Alert.alert("Greška", "Nije moguće otvoriti chat");
      return;
    }

    try {
      const res = await fetch("https://voxhub.onrender.com/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "private",
          userId: userId,
          otherUserId: selectedApartment.owner_id,
        }),
      });

      const chat = await res.json();

      // Prebaci na Chat sekciju i otvori taj chat
      setActiveSection("chat");
      // Ovde možeš da proslediš chat id ako želiš da se odmah otvori
      // Za sada samo prebacuje na Chatovi
    } catch (err) {
      console.error(err);
      Alert.alert("Greška", "Nije moguće otvoriti chat");
    }
  };
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedWorker, setSelectedWorker] = useState<any>(null);
  const userId = Array.isArray(userIdParam) ? userIdParam[0] : userIdParam;

  const [activeSection, setActiveSection] = useState<string | null>(
    role === "radnik" ? null : "apartments"
  );
  const [apartmentsExpanded, setApartmentsExpanded] = useState(false);
  const [rentListOpen, setRentListOpen] = useState(false);
  const [buyListOpen, setBuyListOpen] = useState(false);
  const [selectedApartment, setSelectedApartment] = useState<any>(null);
  const [showRightSidebar, setShowRightSidebar] = useState(
    Platform.OS === "web" && !isTurista
  );
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [selectingFrom, setSelectingFrom] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const insets = useSafeAreaInsets();
  const isPhone = Platform.OS !== "web";
  const router = useRouter();
  const isAdmin = userEmail === "vojin.zivkovic0701@gmail.com";
  const isDesktopOwner =
    Platform.OS === "web" && !isTurista && activeSection === "apartments";

  const handleApartmentsPress = () => {
    if (activeSection === "apartments") {
      setApartmentsExpanded(!apartmentsExpanded);
    } else {
      setActiveSection("apartments");
      setApartmentsExpanded(true);
    }
  };
  const [myWorkerId, setMyWorkerId] = useState<string | null>(null);
  const openApartment = (apt: any) => {
    setSelectedApartment(null);
    setTimeout(() => {
      setSelectedApartment(apt);
    }, 0);
    setActiveSection("apartments");
  };
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [apartments, setApartments] = useState<any[]>([]);
  useEffect(() => {
    const loadApartments = async () => {
      try {
        let url = "https://voxhub.onrender.com/apartments";

        // Ako je vlasnik, šalji njegov ID
        if (role === "vlasnik" && userId) {
          url += `?owner_id=${userId}`;
        }

        const response = await fetch(url);
        const data = await response.json();
        setApartments(data);
      } catch (err) {
        console.error(err);
      }
    };

    loadApartments();
  }, []);

  useEffect(() => {
    const handleCreated = (apt: any) => {
      setApartments((prev: any[]) => {
        if (prev.some((a) => a.id === apt.id)) return prev;
        return [apt, ...prev];
      });
    };

    const handleDeleted = (data: { id: string }) => {
      setApartments((prev: any[]) => prev.filter((a) => a.id !== data.id));
    };

    socket.on("apartment-created", handleCreated);
    socket.on("apartment-deleted", handleDeleted);

    return () => {
      socket.off("apartment-created", handleCreated);
      socket.off("apartment-deleted", handleDeleted);
    };
  }, []);
  const [favorites, setFavorites] = useState<number[]>([]);
  // Polja za uređivanje
  const [ime, setIme] = useState("Petar");
  const [prezime, setPrezime] = useState("");
  const [tipRadnika, setTipRadnika] = useState("Čistač");
  const [opis, setOpis] = useState(
    "Ovde ide opis posla, iskustvo i šta sve radiš."
  );
  const [showRateModal, setShowRateModal] = useState(false);
  const [ratingWorker, setRatingWorker] = useState<any>(null);
  const [selectedStars, setSelectedStars] = useState(0);
  const [telefon, setTelefon] = useState("+381 6x xxx xxxx");
  const [predeoRada, setPredeoRada] = useState("Zlatibor, Čajetina");
  const [profilnaSlika, setProfilnaSlika] = useState<string | null>(null);
  const [pozadinskaSlika, setPozadinskaSlika] = useState<string | null>(null);
  const [hasProfile, setHasProfile] = useState(false);
  const [newProfile, setNewProfile] = useState({
    ime: "",
    tip: "Majstor" as "Majstor" | "Čistač",
    opis: "",
    telefon: "",
    predeo: "",
  });
  const [workers, setWorkers] = useState<Worker[]>([
    {
      id: "1",
      ime: "Petar Petrović",
      tip: "Majstor",
      predeo: "Zlatibor, Čajetina",
      opis: "Radim fasade, molerske radove i slično.",
      ocene: [],
    },
    {
      id: "2",
      ime: "Ana Anić",
      tip: "Čistač",
      predeo: "Zlatibor",
      opis: "Čišćenje apartmana nakon gostiju.",
      ocene: [],
    },
  ]);
  const izaberiSliku = async (tip: "profil" | "pozadina") => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: tip === "profil" ? [1, 1] : [16, 9],
      quality: 0.8,
    });

    if (!result.canceled) {
      if (tip === "profil") {
        setProfilnaSlika(result.assets[0].uri);
      } else {
        setPozadinskaSlika(result.assets[0].uri);
      }
    }
  };
  const updateMyProfile = () => {
    setWorkers((prev) =>
      prev.map((w) =>
        w.id === "1" // ili po imenu: w.ime === newProfile.ime
          ? {
              ...w,
              ime: newProfile.ime,
              tip: newProfile.tip,
              opis: newProfile.opis,
              predeo: newProfile.predeo,
              telefon: newProfile.telefon,
            }
          : w
      )
    );
    Alert.alert("Sačuvano", "Profil je ažuriran");
  };
  const savePrice = () => {
    if (!dateFrom || !dateTo || !newPrice) {
      Alert.alert("Greška", "Popuni sva polja");
      return;
    }
    Alert.alert(
      "Sačuvano",
      `Cena ${newPrice}€ je postavljena od ${dateFrom} do ${dateTo}`
    );
    setShowPriceModal(false);
    setDateFrom("");
    setDateTo("");
    setNewPrice("");
    setSelectingFrom(true);
  };

  return (
    <View style={styles.container}>
      {/* LEFT SIDEBAR */}
      <View
        style={[
          styles.sidebar,
          {
            width: sidebarOpen ? 280 : 0,
            position: isPhone ? "absolute" : "relative",
            zIndex: isPhone ? 100 : 1,
            height: isPhone ? "100%" : "auto",
          },
        ]}
      >
        <View style={[styles.sidebarInner, { paddingTop: insets.top + 8 }]}>
          <View style={styles.header}>
            <View>
              <Text style={styles.userName}>{userName}</Text>
              <Text style={styles.userRole}>{role}</Text>
            </View>
            <Pressable
              onPress={() => setSidebarOpen(false)}
              style={styles.closeBtn}
            >
              <Text style={styles.closeIcon}>✕</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.menu} showsVerticalScrollIndicator={false}>
            {!isTurista && (
              <>
                <Pressable
                  style={[
                    styles.menuItem,
                    activeSection === "apartments" && styles.menuItemActive,
                  ]}
                  onPress={handleApartmentsPress}
                >
                  <Text style={styles.menuIcon}>🏠</Text>
                  <Text style={styles.menuText}>Apartmani</Text>
                </Pressable>

                {apartmentsExpanded && activeSection === "apartments" && (
                  <View style={styles.subMenu}>
                    <Pressable
                      style={styles.subItem}
                      onPress={() => setRentListOpen(!rentListOpen)}
                    >
                      <Text style={styles.subText}>Izdavanje</Text>
                    </Pressable>
                    {rentListOpen && (
                      <View style={styles.apartmentList}>
                        {apartments
                          .filter((apt) => !apt.for_sale)
                          .map((apt) => (
                            <Pressable
                              key={apt.id}
                              style={styles.apartmentItem}
                              onPress={() => openApartment(apt)}
                            >
                              <Text style={styles.apartmentItemText}>
                                {apt.name}
                              </Text>
                            </Pressable>
                          ))}
                        {apartments.filter((apt) => !apt.for_sale).length ===
                          0 && (
                          <Text
                            style={{ color: "#666", padding: 10, fontSize: 12 }}
                          >
                            Nema nekretnina za izdavanje
                          </Text>
                        )}
                      </View>
                    )}

                    <Pressable
                      style={styles.subItem}
                      onPress={() => setBuyListOpen(!buyListOpen)}
                    >
                      <Text style={styles.subText}>Prodaja</Text>
                    </Pressable>
                    {buyListOpen && (
                      <View style={styles.apartmentList}>
                        {apartments
                          .filter((apt) => apt.for_sale)
                          .map((apt) => (
                            <Pressable
                              key={apt.id}
                              style={styles.apartmentItem}
                              onPress={() => openApartment(apt)}
                            >
                              <Text style={styles.apartmentItemText}>
                                {apt.name}
                              </Text>
                            </Pressable>
                          ))}
                        {apartments.filter((apt) => apt.for_sale).length ===
                          0 && (
                          <Text
                            style={{ color: "#666", padding: 10, fontSize: 12 }}
                          >
                            Nema nekretnina za prodaju
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                )}

                <Pressable
                  style={[
                    styles.menuItem,
                    activeSection === "tickets" && styles.menuItemActive,
                  ]}
                  onPress={() => {
                    setActiveSection("tickets");
                    setApartmentsExpanded(false);
                  }}
                >
                  <Text style={styles.menuIcon}>🎫</Text>
                  <Text style={styles.menuText}>Tiketi</Text>
                </Pressable>
              </>
            )}

            <Pressable
              style={[
                styles.menuItem,
                activeSection === "tech" && styles.menuItemActive,
              ]}
              onPress={() => {
                setActiveSection("tech");
                setApartmentsExpanded(false);
              }}
            >
              <Text style={styles.menuIcon}>🛠️</Text>
              <Text style={styles.menuText}>Tech Support</Text>
            </Pressable>

            <Pressable
              style={[
                styles.menuItem,
                activeSection === "chat" && styles.menuItemActive,
              ]}
              onPress={() => {
                setActiveSection("chat");
                setApartmentsExpanded(false);
              }}
            >
              <Text style={styles.menuIcon}>💬</Text>
              <Text style={styles.menuText}>Chatovi</Text>
            </Pressable>

            {(role === "vlasnik" || role === "radnik") && (
              <Pressable
                style={[
                  styles.menuItem,
                  activeSection === "radnici" && styles.menuItemActive,
                ]}
                onPress={() => {
                  setActiveSection("radnici");
                  setApartmentsExpanded(false);
                }}
              >
                <Text style={styles.menuIcon}>🔨</Text>
                <Text style={styles.menuText}>#Radnici</Text>
              </Pressable>
            )}

            {isTurista && (
              <Pressable
                style={[
                  styles.menuItem,
                  activeSection === "apartments" && styles.menuItemActive,
                ]}
                onPress={() => setActiveSection("apartments")}
              >
                <Text style={styles.menuIcon}>🏠</Text>
                <Text style={styles.menuText}>Apartmani</Text>
              </Pressable>
            )}

            {isTurista && (
              <Pressable
                style={[
                  styles.menuItem,
                  activeSection === "favorites" && styles.menuItemActive,
                ]}
                onPress={() => setActiveSection("favorites")}
              >
                <Text style={styles.menuIcon}>⭐</Text>
                <Text style={styles.menuText}>Favorites</Text>
              </Pressable>
            )}
          </ScrollView>

          <Pressable
            style={styles.logoutBtn}
            onPress={() => router.replace("/")}
          >
            <Text style={styles.logoutText}>Odjavi se</Text>
          </Pressable>
        </View>
      </View>

      {sidebarOpen && isPhone && (
        <Pressable
          style={styles.overlay}
          onPress={() => setSidebarOpen(false)}
        />
      )}

      {/* MAIN CONTENT */}
      <View style={{ flex: 1 }}>
        {/* Hamburger */}
        {!sidebarOpen && (
          <Pressable
            onPress={() => setSidebarOpen(true)}
            style={{
              position: "absolute",
              top: insets.top + 12,
              left: 16,
              zIndex: 10,
              width: 40,
              height: 40,
              borderRadius: 10,
              backgroundColor: "#1a1a1a",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#fff", fontSize: 20 }}>☰</Text>
          </Pressable>
        )}
        <View
          style={[
            styles.mainContent,
            isPhone && sidebarOpen && { marginLeft: 0 },
            !sidebarOpen && { paddingLeft: 45 },
          ]}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 16,
              paddingTop: insets.top + 8,
              paddingBottom: 4,
            }}
          >
            {activeSection !== null && activeSection !== "apartments" && (
              <Text style={{ fontSize: 24, fontWeight: "700" }}>
                {activeSection === "favorites" && "Favorites"}
              </Text>
            )}
          </View>
          {role === "radnik" &&
            (activeSection === null || activeSection === "profile") && (
              <SafeAreaView
                style={{ flex: 1, backgroundColor: "#f8f9fa" }}
                edges={["top"]}
              >
                {!hasProfile ? (
                  // Forma za kreiranje profila
                  <ScrollView style={{ flex: 1, padding: 20 }}>
                    <Text
                      style={{
                        fontSize: 26,
                        fontWeight: "bold",
                        marginBottom: 24,
                        color: "#1a1a1a",
                        marginLeft: sidebarOpen ? 0 : 50,
                      }}
                    >
                      Napravi profil
                    </Text>

                    <Text style={{ marginBottom: 6, color: "#555" }}>
                      Ime i prezime
                    </Text>
                    <TextInput
                      style={{
                        backgroundColor: "#fff",
                        borderRadius: 10,
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        fontSize: 16,
                        marginBottom: 12,
                      }}
                      placeholder="Unesi ime i prezime"
                      value={newProfile.ime}
                      onChangeText={(text) =>
                        setNewProfile({ ...newProfile, ime: text })
                      }
                    />

                    <Text style={{ marginBottom: 6, color: "#555" }}>
                      Tip radnika
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        gap: 10,
                        marginBottom: 12,
                      }}
                    >
                      <Pressable
                        style={{
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 20,
                          backgroundColor:
                            newProfile.tip === "Majstor" ? "#007AFF" : "#eee",
                        }}
                        onPress={() =>
                          setNewProfile({ ...newProfile, tip: "Majstor" })
                        }
                      >
                        <Text
                          style={{
                            color:
                              newProfile.tip === "Majstor" ? "#fff" : "#333",
                          }}
                        >
                          Majstor
                        </Text>
                      </Pressable>
                      <Pressable
                        style={{
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 20,
                          backgroundColor:
                            newProfile.tip === "Čistač" ? "#007AFF" : "#eee",
                        }}
                        onPress={() =>
                          setNewProfile({ ...newProfile, tip: "Čistač" })
                        }
                      >
                        <Text
                          style={{
                            color:
                              newProfile.tip === "Čistač" ? "#fff" : "#333",
                          }}
                        >
                          Čistač
                        </Text>
                      </Pressable>
                    </View>

                    <Text style={{ marginBottom: 6, color: "#555" }}>Opis</Text>
                    <TextInput
                      style={{
                        backgroundColor: "#fff",
                        borderRadius: 10,
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        fontSize: 16,
                        height: 80,
                        textAlignVertical: "top",
                        marginBottom: 12,
                      }}
                      placeholder="Opiši šta radiš"
                      multiline
                      value={newProfile.opis}
                      onChangeText={(text) =>
                        setNewProfile({ ...newProfile, opis: text })
                      }
                    />

                    <Text style={{ marginBottom: 6, color: "#555" }}>
                      Telefon
                    </Text>
                    <TextInput
                      style={{
                        backgroundColor: "#fff",
                        borderRadius: 10,
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        fontSize: 16,
                        marginBottom: 12,
                      }}
                      placeholder="+381 ..."
                      value={newProfile.telefon}
                      onChangeText={(text) =>
                        setNewProfile({ ...newProfile, telefon: text })
                      }
                    />

                    <Text style={{ marginBottom: 6, color: "#555" }}>
                      Predeo rada
                    </Text>
                    <TextInput
                      style={{
                        backgroundColor: "#fff",
                        borderRadius: 10,
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        fontSize: 16,
                        marginBottom: 12,
                      }}
                      placeholder="npr. Zlatibor"
                      value={newProfile.predeo}
                      onChangeText={(text) =>
                        setNewProfile({ ...newProfile, predeo: text })
                      }
                    />

                    <Pressable
                      style={{
                        backgroundColor: "#007AFF",
                        paddingVertical: 15,
                        borderRadius: 12,
                        alignItems: "center",
                        marginTop: sidebarOpen ? 0 : 4,
                      }}
                      onPress={() => {
                        if (!hasProfile) {
                          const newId = Date.now().toString();
                          const newWorker = {
                            id: newId,
                            ime: newProfile.ime,
                            tip: newProfile.tip,
                            predeo: newProfile.predeo,
                            opis: newProfile.opis,
                            telefon: newProfile.telefon,
                          };
                          setWorkers([newWorker, ...workers]);
                          setMyWorkerId(newId);
                          setHasProfile(true);
                        }
                        Alert.alert("Sačuvano", "Profil je sačuvan");
                      }}
                    >
                      <Text
                        style={{
                          color: "#fff",
                          fontSize: 16,
                          fontWeight: "600",
                        }}
                      >
                        Sačuvaj profil
                      </Text>
                    </Pressable>
                  </ScrollView>
                ) : (
                  // Postojeći prikaz profila
                  <ScrollView
                    style={{ flex: 1, padding: 20, backgroundColor: "#f8f9fa" }}
                  >
                    <Text
                      style={{
                        fontSize: 26,
                        fontWeight: "bold",
                        marginBottom: 24,
                        color: "#1a1a1a",
                        marginLeft: sidebarOpen ? 0 : 50,
                      }}
                    >
                      Moj profil
                    </Text>

                    {/* Slika */}
                    <View style={{ alignItems: "center", marginBottom: 24 }}>
                      <View
                        style={{
                          width: 110,
                          height: 110,
                          borderRadius: 55,
                          backgroundColor: "#e9ecef",
                          justifyContent: "center",
                          alignItems: "center",
                          overflow: "hidden",
                        }}
                      >
                        {profilnaSlika ? (
                          <Image
                            source={{ uri: profilnaSlika }}
                            style={{ width: "100%", height: "100%" }}
                          />
                        ) : (
                          <Text style={{ fontSize: 40 }}>👤</Text>
                        )}
                      </View>
                    </View>

                    {/* Kartica sa podacima */}
                    <View
                      style={{
                        backgroundColor: "#fff",
                        borderRadius: 16,
                        padding: 20,
                        gap: 18,
                      }}
                    >
                      <View>
                        <Text style={{ fontSize: 14, color: "#666" }}>
                          Ime i prezime
                        </Text>
                        <Text
                          style={{
                            fontSize: 17,
                            fontWeight: "600",
                            marginTop: 4,
                          }}
                        >
                          {newProfile.ime || ime} {prezime}
                        </Text>
                      </View>

                      <View>
                        <Text style={{ fontSize: 14, color: "#666" }}>
                          Tip radnika
                        </Text>
                        <Text
                          style={{
                            fontSize: 17,
                            fontWeight: "600",
                            marginTop: 4,
                            color: "#007AFF",
                          }}
                        >
                          {newProfile.tip || tipRadnika}
                        </Text>
                      </View>

                      <View>
                        <Text style={{ fontSize: 14, color: "#666" }}>
                          Opis
                        </Text>
                        <Text
                          style={{ fontSize: 16, marginTop: 4, lineHeight: 22 }}
                        >
                          {newProfile.opis || opis}
                        </Text>
                      </View>

                      <View>
                        <Text style={{ fontSize: 14, color: "#666" }}>
                          Telefon
                        </Text>
                        <Text style={{ fontSize: 16, marginTop: 4 }}>
                          {newProfile.telefon || telefon}
                        </Text>
                      </View>

                      <View>
                        <Text style={{ fontSize: 14, color: "#666" }}>
                          Predeo rada
                        </Text>
                        <Text style={{ fontSize: 16, marginTop: 4 }}>
                          {newProfile.predeo || predeoRada}
                        </Text>
                      </View>
                    </View>
                    {/* Ocene na mom profilu */}
                    <View style={{ marginTop: 16 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        {[1, 2, 3, 4, 5].map((star) => {
                          const ocene = (newProfile as any).ocene || [];
                          const avg =
                            ocene.length > 0
                              ? ocene.reduce(
                                  (a: number, b: any) => a + b.ocena,
                                  0
                                ) / ocene.length
                              : 0;
                          return (
                            <Text key={star} style={{ fontSize: 20 }}>
                              {star <= Math.round(avg) ? "★" : "☆"}
                            </Text>
                          );
                        })}
                        <Text style={{ marginLeft: 8, fontSize: 15 }}>
                          {(() => {
                            const ocene = (newProfile as any).ocene || [];
                            return ocene.length > 0
                              ? (
                                  ocene.reduce(
                                    (a: number, b: any) => a + b.ocena,
                                    0
                                  ) / ocene.length
                                ).toFixed(2)
                              : "0.00";
                          })()}{" "}
                          ({((newProfile as any).ocene || []).length})
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      style={{
                        backgroundColor: "#007AFF",
                        paddingVertical: 15,
                        borderRadius: 12,
                        alignItems: "center",
                        marginTop: 28,
                      }}
                      onPress={() => setShowEditProfile(true)}
                    >
                      <Text
                        style={{
                          color: "#fff",
                          fontSize: 16,
                          fontWeight: "600",
                        }}
                      >
                        Uredi profil
                      </Text>
                    </Pressable>
                  </ScrollView>
                )}
              </SafeAreaView>
            )}
          {(role === "radnik" || role === "vlasnik") &&
            activeSection === "radnici" && (
              <Workers
                workers={workers}
                onBack={
                  role === "radnik"
                    ? () => setActiveSection("profile")
                    : undefined
                }
                onSelectWorker={(worker) => {
                  setSelectedWorker(worker);
                  setActiveSection("worker-profile");
                }}
              />
            )}

          {activeSection === "apartments" && (
            <Apartments
              role={role}
              isTurista={isTurista}
              favorites={favorites}
              setFavorites={setFavorites}
              apartments={apartments}
              setApartments={setApartments}
              selectedApartment={selectedApartment}
              setSelectedApartment={setSelectedApartment}
              sidebarOpen={sidebarOpen}
              setSidebarOpen={setSidebarOpen}
              userId={userId}
              onApartmentSelected={(apt: any) => {
                setSelectedApartment(apt);
              }}
            />
          )}

          {activeSection === "worker-profile" && selectedWorker && (
            <SafeAreaView
              style={{ flex: 1, backgroundColor: "#f8f9fa" }}
              edges={["top"]}
            >
              <ScrollView
                style={{ flex: 1, padding: 20, backgroundColor: "#f8f9fa" }}
              >
                <Pressable
                  onPress={() => setActiveSection("radnici")}
                  style={{
                    marginBottom: 16,
                    marginLeft: sidebarOpen ? 0 : 50, // ili fiksno 50
                    flexDirection: "row",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "#007AFF", marginBottom: 16 }}>
                    ← Nazad
                  </Text>
                </Pressable>

                <View style={{ alignItems: "center", marginBottom: 24 }}>
                  <View
                    style={{
                      width: 110,
                      height: 110,
                      borderRadius: 55,
                      backgroundColor: "#e9ecef",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 40 }}>👤</Text>
                  </View>
                </View>

                <View
                  style={{
                    backgroundColor: "#fff",
                    borderRadius: 16,
                    padding: 20,
                    gap: 18,
                  }}
                >
                  <View>
                    <Text style={{ fontSize: 14, color: "#666" }}>
                      Ime i prezime
                    </Text>
                    <Text
                      style={{ fontSize: 17, fontWeight: "600", marginTop: 4 }}
                    >
                      {selectedWorker.ime}
                    </Text>
                  </View>

                  <View>
                    <Text style={{ fontSize: 14, color: "#666" }}>
                      Tip radnika
                    </Text>
                    <Text
                      style={{
                        fontSize: 17,
                        fontWeight: "600",
                        marginTop: 4,
                        color: "#007AFF",
                      }}
                    >
                      {selectedWorker.tip}
                    </Text>
                  </View>

                  <View>
                    <Text style={{ fontSize: 14, color: "#666" }}>Opis</Text>
                    <Text
                      style={{ fontSize: 16, marginTop: 4, lineHeight: 22 }}
                    >
                      {selectedWorker.opis}
                    </Text>
                  </View>

                  <View>
                    <Text style={{ fontSize: 14, color: "#666" }}>Telefon</Text>
                    <Text style={{ fontSize: 16, marginTop: 4 }}>
                      {selectedWorker.telefon || "Nije unet"}
                    </Text>
                  </View>

                  <View>
                    <Text style={{ fontSize: 14, color: "#666" }}>
                      Predeo rada
                    </Text>
                    <Text style={{ fontSize: 16, marginTop: 4 }}>
                      {selectedWorker.predeo}
                    </Text>
                  </View>
                  {/* Ocene */}
                  <View style={{ marginTop: 20 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <Pressable
                        onPress={() => {
                          setRatingWorker(selectedWorker);
                          setSelectedStars(0);
                          setShowRateModal(true);
                        }}
                        style={{
                          backgroundColor: "#007AFF",
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 10,
                        }}
                      >
                        <Text style={{ color: "#fff", fontWeight: "600" }}>
                          Oceni
                        </Text>
                      </Pressable>

                      {/* Prosek zvezdice */}
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        {[1, 2, 3, 4, 5].map((star) => {
                          const ocene = selectedWorker?.ocene || [];
                          const avg =
                            ocene.length > 0
                              ? ocene.reduce(
                                  (a: number, b: any) => a + b.ocena,
                                  0
                                ) / ocene.length
                              : 0;
                          return (
                            <Text key={star} style={{ fontSize: 20 }}>
                              {star <= Math.round(avg) ? "★" : "☆"}
                            </Text>
                          );
                        })}
                        <Text style={{ marginLeft: 8, fontSize: 15 }}>
                          {(() => {
                            const ocene = selectedWorker?.ocene || [];
                            return ocene.length > 0
                              ? (
                                  ocene.reduce(
                                    (a: number, b: any) => a + b.ocena,
                                    0
                                  ) / ocene.length
                                ).toFixed(2)
                              : "0.00";
                          })()}{" "}
                          ({(selectedWorker?.ocene || []).length})
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </ScrollView>
            </SafeAreaView>
          )}

          {activeSection === "tickets" && !isTurista && (
            <Tickets role={role} userName={userName} userId={userId} />
          )}

          {activeSection === "tech" &&
            (isAdmin ? <TechSupportAdmin /> : <TechSupport />)}

          {activeSection === "chat" && <Chat />}

          {activeSection === "favorites" && isTurista && (
            <Favorites
              apartments={apartments}
              favorites={favorites}
              onSelect={(apt) => {
                setSelectedApartment(apt);
                setActiveSection("details");
              }}
            />
          )}

          {activeSection === "details" && selectedApartment && (
            <View style={styles.detailsView}>
              <Text style={styles.detailsTitle}>{selectedApartment.name}</Text>
              <Text style={styles.detailsCity}>{selectedApartment.city}</Text>
              <View style={styles.mapPlaceholder}>
                <Text style={{ color: "#888" }}>Mapa</Text>
              </View>
              <Text style={styles.detailsDesc}>
                {selectedApartment.description}
              </Text>
              <Text style={styles.detailsPrice}>
                Cena: {selectedApartment.price_per_night || 50}€ / noć
              </Text>

              <Text style={styles.detailsContact}>
                Kontakt: {selectedApartment.owner_phone || "Nije unet"}
              </Text>
              <Text style={styles.detailsContact}>
                Email: {selectedApartment.owner_email || "Nije unet"}
              </Text>

              {/* Dugme za chat */}
              <Pressable
                style={{
                  backgroundColor: "#007AFF",
                  paddingVertical: 14,
                  borderRadius: 10,
                  alignItems: "center",
                  marginTop: 20,
                }}
                onPress={openPrivateChatWithOwner}
              >
                <Text
                  style={{ color: "#fff", fontWeight: "600", fontSize: 16 }}
                >
                  Pošalji poruku vlasniku
                </Text>
              </Pressable>
            </View>
          )}
          {showRateModal && ratingWorker && (
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(0,0,0,0.5)",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <View
                style={{
                  backgroundColor: "#fff",
                  borderRadius: 16,
                  padding: 24,
                  width: "80%",
                  maxWidth: 320,
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ fontSize: 18, fontWeight: "600", marginBottom: 16 }}
                >
                  Oceni {ratingWorker.ime}
                </Text>

                {/* Zvezdice */}
                <View
                  style={{ flexDirection: "row", gap: 8, marginBottom: 20 }}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Pressable
                      key={star}
                      onPress={() => setSelectedStars(star)}
                    >
                      <Text style={{ fontSize: 36 }}>
                        {star <= selectedStars ? "★" : "☆"}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {/* Dugmad */}
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <Pressable
                    onPress={() => setShowRateModal(false)}
                    style={{
                      paddingHorizontal: 20,
                      paddingVertical: 12,
                      borderRadius: 10,
                      backgroundColor: "#eee",
                    }}
                  >
                    <Text>Otkaži</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      if (selectedStars === 0) return;

                      const currentUserId = "current-user"; // privremeno

                      setWorkers((prev) =>
                        prev.map((w) => {
                          if (w.id !== ratingWorker.id) return w;

                          const existing = w.ocene || [];
                          const alreadyRated = existing.findIndex(
                            (o: any) => o.userId === currentUserId
                          );

                          let newOcene;
                          if (alreadyRated >= 0) {
                            newOcene = existing.map((o: any, i: number) =>
                              i === alreadyRated
                                ? { ...o, ocena: selectedStars }
                                : o
                            );
                          } else {
                            newOcene = [
                              ...existing,
                              { userId: currentUserId, ocena: selectedStars },
                            ];
                          }

                          return { ...w, ocene: newOcene };
                        })
                      );

                      setSelectedWorker((prev: any) => {
                        if (!prev) return prev;
                        const existing = prev.ocene || [];
                        const alreadyRated = existing.findIndex(
                          (o: any) => o.userId === currentUserId
                        );
                        let newOcene;
                        if (alreadyRated >= 0) {
                          newOcene = existing.map((o: any, i: number) =>
                            i === alreadyRated
                              ? { ...o, ocena: selectedStars }
                              : o
                          );
                        } else {
                          newOcene = [
                            ...existing,
                            { userId: currentUserId, ocena: selectedStars },
                          ];
                        }
                        return { ...prev, ocene: newOcene };
                      });

                      setShowRateModal(false);
                    }}
                    style={{
                      paddingHorizontal: 20,
                      paddingVertical: 12,
                      borderRadius: 10,
                      backgroundColor: "#007AFF",
                    }}
                  >
                    <Text style={{ color: "#fff", fontWeight: "600" }}>
                      Pošalji
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
        </View>
      </View>
      {/* PRICE MODAL */}
      <Modal visible={showPriceModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Izmeni cene</Text>
            <Text style={styles.modalLabel}>
              Datum od: {dateFrom || "nije odabran"}
            </Text>
            <Text style={styles.modalLabel}>
              Datum do: {dateTo || "nije odabran"}
            </Text>
            <Text style={{ fontSize: 13, color: "#666", marginBottom: 8 }}>
              {selectingFrom
                ? "Klikni prvi datum (od)"
                : "Klikni drugi datum (do)"}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Unesi datum od (YYYY-MM-DD)"
              value={dateFrom}
              onChangeText={setDateFrom}
            />
            <TextInput
              style={styles.input}
              placeholder="Unesi datum do (YYYY-MM-DD)"
              value={dateTo}
              onChangeText={setDateTo}
            />
            <TextInput
              style={styles.input}
              placeholder="Nova cena (€)"
              value={newPrice}
              onChangeText={setNewPrice}
              keyboardType="numeric"
            />
            <Pressable style={styles.actionBtn} onPress={savePrice}>
              <Text style={styles.actionText}>Sačuvaj</Text>
            </Pressable>
            <Pressable
              style={[styles.actionBtn, { backgroundColor: "#666" }]}
              onPress={() => {
                setShowPriceModal(false);
                setSelectingFrom(true);
              }}
            >
              <Text style={styles.actionText}>Otkaži</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {/* Modal - Uredi profil */}
      <Modal visible={showEditProfile} transparent animationType="slide">
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: "#fff",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 20,
              maxHeight: "90%",
            }}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text
                style={{ fontSize: 22, fontWeight: "bold", marginBottom: 20 }}
              >
                Uredi profil
              </Text>
              {/* Profilna slika */}
              <Text style={{ marginBottom: 8, color: "#555" }}>
                Profilna slika *
              </Text>
              <Pressable
                onPress={() => izaberiSliku("profil")}
                style={{
                  height: 100,
                  backgroundColor: "#f0f0f0",
                  borderRadius: 12,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 16,
                  overflow: "hidden",
                }}
              >
                {profilnaSlika ? (
                  <Image
                    source={{ uri: profilnaSlika }}
                    style={{ width: "100%", height: "100%" }}
                  />
                ) : (
                  <Text>Dodaj sliku</Text>
                )}
              </Pressable>

              {/* Pozadinska slika (nije obavezna) */}
              <Text style={{ marginBottom: 8, color: "#555" }}>
                Pozadinska slika
              </Text>
              <Pressable
                onPress={() => izaberiSliku("pozadina")}
                style={{
                  height: 80,
                  backgroundColor: "#f0f0f0",
                  borderRadius: 12,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 20,
                  overflow: "hidden",
                }}
              >
                {pozadinskaSlika ? (
                  <Image
                    source={{ uri: pozadinskaSlika }}
                    style={{ width: "100%", height: "100%" }}
                  />
                ) : (
                  <Text>Dodaj pozadinu (opciono)</Text>
                )}
              </Pressable>
              <Text style={{ marginBottom: 6, color: "#555" }}>Ime *</Text>
              <TextInput
                value={ime}
                onChangeText={setIme}
                style={{
                  borderWidth: 1,
                  borderColor: "#ddd",
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 16,
                }}
              />

              <Text style={{ marginBottom: 6, color: "#555" }}>
                Tip radnika *
              </Text>
              <TextInput
                value={tipRadnika}
                onChangeText={setTipRadnika}
                style={{
                  borderWidth: 1,
                  borderColor: "#ddd",
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 16,
                }}
              />

              <Text style={{ marginBottom: 6, color: "#555" }}>Opis *</Text>
              <TextInput
                value={opis}
                onChangeText={setOpis}
                multiline
                style={{
                  borderWidth: 1,
                  borderColor: "#ddd",
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 16,
                  height: 100,
                  textAlignVertical: "top",
                }}
              />

              <Text style={{ marginBottom: 6, color: "#555" }}>Telefon *</Text>
              <TextInput
                value={telefon}
                onChangeText={setTelefon}
                style={{
                  borderWidth: 1,
                  borderColor: "#ddd",
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 16,
                }}
              />

              <Text style={{ marginBottom: 6, color: "#555" }}>
                Predeo rada *
              </Text>
              <TextInput
                value={predeoRada}
                onChangeText={setPredeoRada}
                style={{
                  borderWidth: 1,
                  borderColor: "#ddd",
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 24,
                }}
              />

              {/* Dugmad */}
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Pressable
                  style={{
                    flex: 1,
                    backgroundColor: "#eee",
                    paddingVertical: 14,
                    borderRadius: 12,
                    alignItems: "center",
                  }}
                  onPress={() => setShowEditProfile(false)}
                >
                  <Text style={{ fontWeight: "600" }}>Otkaži</Text>
                </Pressable>

                <Pressable
                  style={{
                    flex: 1,
                    backgroundColor: "#007AFF",
                    paddingVertical: 14,
                    borderRadius: 12,
                    alignItems: "center",
                  }}
                  onPress={() => {
                    setNewProfile({
                      ime: ime,
                      tip: tipRadnika as "Majstor" | "Čistač",
                      opis: opis,
                      telefon: telefon,
                      predeo: predeoRada,
                    });

                    setWorkers((prev) =>
                      prev.map((w) =>
                        w.id === myWorkerId
                          ? {
                              ...w,
                              ime: ime,
                              tip: tipRadnika as "Majstor" | "Čistač",
                              opis: opis,
                              predeo: predeoRada,
                              telefon: telefon,
                            }
                          : w
                      )
                    );

                    setShowEditProfile(false);
                    Alert.alert("Sačuvano", "Profil je ažuriran");
                  }}
                >
                  <Text style={{ color: "#fff", fontWeight: "600" }}>
                    Sačuvaj
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#f5f5f5",
  },
  sidebar: {
    backgroundColor: "#1a1a1a",
    height: "100%",
    zIndex: 100,
    overflow: "hidden",
  },
  sidebarInner: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  userName: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  userRole: {
    color: "#aaa",
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  closeIcon: {
    color: "#fff",
    fontSize: 20,
  },
  menu: {
    flex: 1,
    paddingHorizontal: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
  },
  menuItemActive: {
    backgroundColor: "#2d2d2d",
  },
  menuIcon: {
    fontSize: 18,
    marginRight: 12,
  },
  menuText: {
    color: "#fff",
    fontSize: 15.5,
    fontWeight: "500",
  },
  subMenu: {
    marginLeft: 32,
    marginBottom: 8,
  },
  subItem: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 2,
  },
  subText: {
    color: "#ccc",
    fontSize: 14,
  },
  apartmentList: {
    marginLeft: 12,
    marginTop: 4,
  },
  apartmentItem: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  apartmentItemText: {
    color: "#bbb",
    fontSize: 13,
  },
  logoutBtn: {
    backgroundColor: "#dc3545",
    marginHorizontal: 12,
    marginBottom: 16,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  logoutText: {
    color: "#fff",
    fontSize: 15.5,
    fontWeight: "600",
  },
  mainContent: {
    flex: 1,
  },
  hamburger: {
    position: "absolute",
    left: 12,
    zIndex: 50,
    backgroundColor: "#1a1a1a",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  hamburgerIcon: {
    color: "#fff",
    fontSize: 22,
  },
  placeholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  placeholderText: {
    fontSize: 18,
    color: "#888",
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 90,
  },
  rightSidebar: {
    width: 320,
    backgroundColor: "#fff",
    borderLeftWidth: 1,
    borderLeftColor: "#e0e0e0",
    padding: 16,
    zIndex: 80,
  },
  rightHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  rightTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#000",
  },
  rightText: {
    fontSize: 14,
    color: "#666",
    marginBottom: 12,
  },
  mapPlaceholder: {
    height: 140,
    backgroundColor: "#f0f0f0",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  desc: {
    fontSize: 14,
    color: "#333",
    marginBottom: 16,
  },
  actionBtn: {
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 10,
  },
  actionText: {
    color: "#fff",
    fontWeight: "600",
  },
  detailsView: {
    flex: 1,
    padding: 20,
  },
  detailsTitle: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 8,
  },
  detailsCity: {
    fontSize: 16,
    color: "#666",
    marginBottom: 16,
  },
  detailsDesc: {
    fontSize: 15,
    marginTop: 16,
    marginBottom: 16,
  },
  detailsPrice: {
    fontSize: 18,
    fontWeight: "600",
    color: "#007AFF",
    marginBottom: 12,
  },
  detailsContact: {
    fontSize: 15,
    marginBottom: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: "85%",
    maxWidth: 400,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
    textAlign: "center",
  },
  modalLabel: {
    fontSize: 14,
    marginBottom: 4,
    color: "#333",
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 4,
  },

  tipBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#eee",
  },
  tipBtnActive: {
    backgroundColor: "#007AFF",
  },
  saveBtn: {
    backgroundColor: "#007AFF",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
  },
});
