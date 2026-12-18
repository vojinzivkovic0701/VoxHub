import { useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Props = {
  apartment: any;
  onBack: () => void;
  isTurista?: boolean;
  onRate?: (apartmentId: number, stars: number) => void;
  onEdit?: (apartment: any) => void;
  userId?: string | number | null;
  onOpenChat?: () => void;
};

export default function ApartmentDetails({
  apartment,
  onBack,
  isTurista,
  onRate,
  onEdit,
  userId,
}: Props) {
  if (!apartment) return null;

  const [showRateModal, setShowRateModal] = useState(false);
  const [selectedStars, setSelectedStars] = useState(0);

  const getCurrentPrice = (apt: any) => {
    if (!apt.price_rules) return apt.pricePerNight || 0;

    const today = new Date();
    const day = today.getDate();
    const month = today.getMonth();

    // Specijalni periodi
    if (apt.price_rules.specialRanges) {
      for (const range of apt.price_rules.specialRanges) {
        if (!range.from || !range.to || !range.price) continue;
        const [fromDay, fromMonth] = range.from.split(".").map(Number);
        const [toDay, toMonth] = range.to.split(".").map(Number);
        const start = (fromMonth - 1) * 100 + fromDay;
        const end = (toMonth - 1) * 100 + toDay;
        const current = month * 100 + day;

        if (start > end) {
          if (current >= start || current <= end) return Number(range.price);
        } else {
          if (current >= start && current <= end) return Number(range.price);
        }
      }
    }

    // Mesečna cena
    if (apt.price_rules.monthlyPrices?.[month] !== undefined) {
      return apt.price_rules.monthlyPrices[month];
    }

    return apt.price_rules.basePrice || apt.pricePerNight || 0;
  };

  const ocene = apartment.ocene || [];
  const avg =
    ocene.length > 0
      ? ocene.reduce((a: number, b: any) => a + b.ocena, 0) / ocene.length
      : 0;

  const submitRating = () => {
    if (selectedStars === 0 || !onRate) return;
    onRate(apartment.id, selectedStars);
    setShowRateModal(false);
    setSelectedStars(0);
  };

  return (
    <ScrollView style={styles.container}>
      <Pressable onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← Nazad</Text>
      </Pressable>

      <Text style={styles.title}>{apartment.name}</Text>

      {apartment.images?.length > 0 ? (
        <ScrollView horizontal style={styles.imageRow}>
          {apartment.images.map((uri: string, i: number) => (
            <Image key={i} source={{ uri }} style={styles.image} />
          ))}
        </ScrollView>
      ) : (
        <View style={styles.imagePlaceholder}>
          <Text style={{ color: "#888" }}>Nema slika</Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.label}>Lokacija</Text>
        <Text style={styles.value}>{apartment.location || apartment.city}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Opis</Text>
        <Text style={styles.value}>
          {apartment.description || "Nema opisa."}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Cena</Text>
        <Text style={styles.price}>
          {apartment.for_sale || apartment.forSale
            ? apartment.price_per_night
              ? `${apartment.price_per_night}€`
              : "Cena na upit"
            : (() => {
                const price = getCurrentPrice(apartment);
                return price > 0 ? `${price}€ / noć` : "Na upit";
              })()}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Maksimalan broj gostiju</Text>
        <Text style={styles.value}>
          {apartment.max_guests || apartment.maxGuests || "Nije navedeno"}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Sadržaj</Text>
        <Text style={styles.value}>
          {apartment.amenities && apartment.amenities.length > 0
            ? apartment.amenities.join(", ")
            : "Nema navedenog sadržaja"}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Kontakt</Text>
        <Text style={styles.value}>{apartment.owner_name || "-"}</Text>
        <Text style={styles.value}>{apartment.owner_phone || "-"}</Text>
        <Text style={styles.value}>{apartment.owner_email || "-"}</Text>
      </View>
      {isTurista && (
        <Pressable
          style={{
            backgroundColor: "#007AFF",
            paddingVertical: 10,
            paddingHorizontal: 20,
            borderRadius: 8,
            alignSelf: "flex-start",
            marginHorizontal: 16,
            marginBottom: 20,
          }}
          onPress={async () => {
            if (!userId || !apartment.owner_id) {
              alert("Nije moguće otvoriti chat");
              return;
            }

            console.log("Šaljem:", {
              type: "private",
              userId: userId,
              otherUserId: apartment.owner_id,
            });

            try {
              const res = await fetch("https://voxhub.onrender.com/chats", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  type: "private",
                  userId: userId,
                  otherUserId: apartment.owner_id,
                }),
              });

              const data = await res.json();
              console.log("Odgovor servera:", data);
              alert("Chat otvoren");
            } catch (err) {
              console.error(err);
              alert("Greška pri otvaranju chata");
            }
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>
            Pošalji poruku
          </Text>
        </Pressable>
      )}
      {!isTurista && (
        <Pressable
          style={styles.editButton}
          onPress={() => onEdit && onEdit(apartment)}
        >
          <Text style={styles.editButtonText}>Izmeni nekretninu</Text>
        </Pressable>
      )}
      {/* Ocene - sada na dnu */}
      <View style={[styles.section, styles.ratingSection]}>
        <Text style={styles.label}>Ocena</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Text key={star} style={{ fontSize: 22 }}>
              {star <= Math.round(avg) ? "★" : "☆"}
            </Text>
          ))}
          <Text style={{ marginLeft: 8, fontSize: 16 }}>
            {avg.toFixed(2)} ({ocene.length})
          </Text>
        </View>

        {isTurista && (
          <Pressable
            style={styles.rateBtn}
            onPress={() => setShowRateModal(true)}
          >
            <Text style={styles.rateBtnText}>Oceni</Text>
          </Pressable>
        )}
      </View>

      {/* Modal za ocenjivanje ostaje isti */}
      <Modal visible={showRateModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Oceni {apartment.name}</Text>

            <View style={{ flexDirection: "row", gap: 8, marginVertical: 20 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable key={star} onPress={() => setSelectedStars(star)}>
                  <Text style={{ fontSize: 36 }}>
                    {star <= selectedStars ? "★" : "☆"}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: "#eee" }]}
                onPress={() => setShowRateModal(false)}
              >
                <Text>Otkaži</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: "#007AFF" }]}
                onPress={submitRating}
              >
                <Text style={{ color: "#fff", fontWeight: "600" }}>
                  Pošalji
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  backBtn: {
    padding: 16,
  },
  backText: {
    color: "#007bff",
    fontSize: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  ratingSection: {
    marginTop: 10,
    marginBottom: 40,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: "#eee",
    paddingTop: 20,
  },
  rateBtn: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  rateBtnText: {
    color: "#fff",
    fontWeight: "600",
  },
  imageRow: {
    marginBottom: 16,
  },
  image: {
    width: 300,
    height: 200,
    borderRadius: 12,
    marginLeft: 16,
  },
  imagePlaceholder: {
    height: 200,
    backgroundColor: "#e0e0e0",
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 6,
    color: "#333",
  },
  value: {
    fontSize: 15,
    color: "#555",
    lineHeight: 22,
  },
  price: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#28a745",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    width: "80%",
    maxWidth: 320,
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  modalBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  editButton: {
    backgroundColor: "#007bff",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 30,
    marginHorizontal: 16,
  },
  editButtonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
});
