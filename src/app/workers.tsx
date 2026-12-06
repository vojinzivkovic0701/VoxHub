import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
type Worker = {
  id: string;
  ime: string;
  tip: "Majstor" | "Čistač";
  predeo: string;
  opis: string;
  slika?: string;
  dostupanOd?: string;
};
interface Props {
  workers: {
    id: string;
    ime: string;
    tip: string;
    predeo: string;
    opis: string;
    dostupanOd?: string;
    slika?: string;
    telefon?: string;
  }[];
  onBack?: () => void;
  onSelectWorker: (worker: any) => void;
}

export default function Workers({ workers, onBack, onSelectWorker }: Props) {
  const [search, setSearch] = useState("");
  const [showFilter, setShowFilter] = useState(false);

  const [tipFilter, setTipFilter] = useState<"Svi" | "Majstor" | "Čistač">(
    "Svi"
  );
  const [predeoFilter, setPredeoFilter] = useState("");
  const [dostupanOd, setDostupanOd] = useState<string>("");
  const [showDatePicker, setShowDatePicker] = useState(false);

  const filtered = workers.filter((w) => {
    const matchSearch =
      w.ime.toLowerCase().includes(search.toLowerCase()) ||
      w.opis.toLowerCase().includes(search.toLowerCase()) ||
      w.predeo.toLowerCase().includes(search.toLowerCase());

    const matchTip = tipFilter === "Svi" || w.tip === tipFilter;
    const matchPredeo = predeoFilter
      ? w.predeo.toLowerCase().includes(predeoFilter.toLowerCase())
      : true;

    const matchDatum = dostupanOd
      ? w.dostupanOd && w.dostupanOd >= dostupanOd
      : true;

    return matchSearch && matchTip && matchPredeo && matchDatum;
  });

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#f8f9fa" }}
      edges={["top"]}
    >
      <View style={styles.container}>
        {/* Search + Filter */}
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Pretraži radnike ili posao..."
            placeholderTextColor="#555" // tamnija boja za placeholder
            value={search}
            onChangeText={setSearch}
          />
          <Pressable
            style={styles.filterBtn}
            onPress={() => setShowFilter(!showFilter)}
          >
            <Text style={{ fontSize: 20 }}>⚙️</Text>
          </Pressable>
        </View>

        {/* Filter panel */}
        {showFilter && (
          <View style={styles.filterPanel}>
            <Text style={styles.filterTitle}>Tip radnika</Text>
            <View style={styles.tipRow}>
              {(["Svi", "Majstor", "Čistač"] as const).map((tip) => (
                <Pressable
                  key={tip}
                  style={[
                    styles.tipBtn,
                    tipFilter === tip && styles.tipBtnActive,
                  ]}
                  onPress={() => setTipFilter(tip)}
                >
                  <Text
                    style={[
                      styles.tipBtnText,
                      tipFilter === tip && styles.tipBtnTextActive,
                    ]}
                  >
                    {tip}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.filterTitle}>Predeo</Text>
            <TextInput
              style={styles.filterInput}
              placeholder="npr. Zlatibor"
              value={predeoFilter}
              onChangeText={setPredeoFilter}
            />

            <Text style={styles.filterTitle}>Dostupan od</Text>

            {Platform.OS === "web" ? (
              <input
                type="date"
                value={dostupanOd}
                onChange={(e) => setDostupanOd(e.target.value)}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  border: "none",
                  backgroundColor: "#f5f5f5",
                  fontSize: 16,
                  width: "100%",
                }}
              />
            ) : (
              <>
                <Pressable
                  style={styles.dateBtn}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Text>{dostupanOd || "Izaberi datum"}</Text>
                </Pressable>

                {showDatePicker && (
                  <DateTimePicker
                    value={dostupanOd ? new Date(dostupanOd) : new Date()}
                    mode="date"
                    display="default"
                    onChange={(event, selectedDate) => {
                      setShowDatePicker(false);
                      if (selectedDate) {
                        const yyyy = selectedDate.getFullYear();
                        const mm = String(selectedDate.getMonth() + 1).padStart(
                          2,
                          "0"
                        );
                        const dd = String(selectedDate.getDate()).padStart(
                          2,
                          "0"
                        );
                        setDostupanOd(`${yyyy}-${mm}-${dd}`);
                      }
                    }}
                  />
                )}
              </>
            )}

            {dostupanOd !== "" && (
              <Pressable onPress={() => setDostupanOd("")}>
                <Text style={{ color: "#ff4444", marginTop: 6 }}>
                  Obriši datum
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {onBack && (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "flex-end",
              paddingHorizontal: 16,
              paddingTop: 8,
            }}
          >
            <Pressable onPress={onBack}>
              <Text style={{ color: "#007AFF", fontSize: 16 }}>
                Nazad na profil →
              </Text>
            </Pressable>
          </View>
        )}

        {/* Kartice */}
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingLeft: 16,
            paddingRight: 16,
            paddingBottom: 20,
          }}
          ListEmptyComponent={
            <Text style={{ marginTop: 40, color: "#888" }}>Nema radnika</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              style={{
                width: 180,
                backgroundColor: "#fff",
                borderRadius: 12,
                padding: 12,
                marginBottom: 10,
                shadowColor: "#000",
                shadowOpacity: 0.05,
                shadowRadius: 6,
                elevation: 2,
              }}
              onPress={() => onSelectWorker(item)} // ← dodaj ovo
            >
              <View
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 25,
                  backgroundColor: "#eee",
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Text style={{ fontSize: 22 }}>👤</Text>
              </View>

              <Text
                style={{ fontSize: 15, fontWeight: "600" }}
                numberOfLines={1}
              >
                {item.ime}
              </Text>
              <Text style={{ fontSize: 13, color: "#007AFF", marginTop: 2 }}>
                {item.tip}
              </Text>
              <Text
                style={{ fontSize: 12, color: "#555", marginTop: 4 }}
                numberOfLines={2}
              >
                {item.opis}
              </Text>
              <Text style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                {item.predeo}
              </Text>
            </Pressable>
          )}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa" },
  searchRow: {
    flexDirection: "row",
    padding: 12,
    paddingLeft: 70, // pomeri search bar desno od hamburgera
    gap: 10,
    alignItems: "center",
  },

  searchInput: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: "#1a1a1a", // tamniji tekst
  },
  filterBtn: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 12,
  },
  filterPanel: {
    backgroundColor: "#fff",
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 14,
    borderRadius: 12,
    gap: 6,
  },
  filterTitle: { fontWeight: "600", marginTop: 6, marginBottom: 4 },
  tipRow: { flexDirection: "row", gap: 8 },
  tipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#eee",
  },
  tipBtnActive: { backgroundColor: "#007AFF" },
  tipBtnText: { color: "#333" },
  tipBtnTextActive: { color: "#fff", fontWeight: "600" },
  filterInput: {
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dateBtn: {
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  list: { padding: 12, gap: 8, alignItems: "flex-start" },
  card: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    gap: 10,
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 8,
    maxWidth: "100%",
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#eee",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImg: {
    width: "100%",
    height: "100%",
    borderRadius: 24,
  },
  ime: {
    fontSize: 16,
    fontWeight: "600",
  },
  tip: {
    fontSize: 13,
    color: "#007AFF",
    marginTop: 1,
  },
  opis: {
    fontSize: 13,
    color: "#555",
    marginTop: 2,
  },
  predeo: {
    fontSize: 12,
    color: "#888",
    marginTop: 2,
  },
  empty: {
    textAlign: "center",
    marginTop: 40,
    color: "#888",
  },
});
